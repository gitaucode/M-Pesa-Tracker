// ============================================================
// M-PESA TRACKER — app.js
// Router, all screen logic, charts, SMS bridge
// ============================================================

'use strict';

// ── STATE ──────────────────────────────────────────────────
const State = {
  screen: 'dashboard',
  transactions: [],
  budgets: {},
  settings: { alerts: true },
  catPeriod: 'all',
  rptPeriod: 'all',
  txFilter: 'all',
  txSearch: '',
  txDateFilter: 'all',
  txAmountMin: '',
  txAmountMax: '',
  txCategoryFilter: 'all',
  customRules: [],
  charts: {},
  editingTxId: null,
  editingBudgetCat: null,
  dailyLimit: 3000,
  privacyMode: false,
  userProfile: null,
  WORKER_URL: 'https://mpesa-tracker-api.stephen-gitau.workers.dev'
};

// ── UTILS ──────────────────────────────────────────────────
const Utils = {
  icon(name, size = 18, color = '') {
    return `<i data-lucide="${name}" style="width:${size}px;height:${size}px;stroke-width:2;${color ? 'color:'+color+';' : ''}display:block;"></i>`;
  },

  fmt(n) {
    if (State.privacyMode) return 'KES ***';
    return 'KES ' + Math.abs(n).toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  },
  fmtFull(n) {
    if (State.privacyMode) return 'KES ***';
    return 'KES ' + n.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
  },
  fmtTime(iso) {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
  },
  fmtDateGroup(iso) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' });
  },
  isExpense(type) {
    return ['send_money','buy_goods','paybill','withdraw','airtime','bank_transfer','fuliza_repay'].includes(type);
  },
  setBtnLoading(btnId, isLoading, text = '') {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalText = btn.dataset.originalText || btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span style="display:inline-block;animation:spin 1s linear infinite;margin-right:8px;"><i data-lucide="loader-2" style="width:18px;height:18px;"></i></span> ${text || 'Loading...'}`;
      if (window.lucide) window.lucide.createIcons();
    } else {
      btn.disabled = false;
      btn.innerHTML = btn.dataset.originalText;
    }
  },
  isIncome(type) {
    return ['receive_money','deposit','reversal','fuliza_borrow'].includes(type);
  },
  txSign(type) {
    return Utils.isExpense(type) ? -1 : 1;
  },
  getMonth(iso) { return new Date(iso).getMonth(); }, // 0-indexed
  getYear(iso)  { return new Date(iso).getFullYear(); },
  periodDate(period) {
    const monthsAgo = { jun: 0, may: 1, apr: 2 }[period];
    if (monthsAgo === undefined) return null;
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth() - monthsAgo, 1);
  },
  filterByPeriod(txs, period) {
    const target = Utils.periodDate(period);
    if (!target) return txs;
    return txs.filter(tx => {
      const m = Utils.getMonth(tx.date);
      const y = Utils.getYear(tx.date);
      return m === target.getMonth() && y === target.getFullYear();
    });
  },
  groupByCategory(txs) {
    const spend = {};
    txs.filter(tx => Utils.isExpense(tx.type) && tx.category !== 'loans_fuliza').forEach(tx => {
      const cat = tx.userCategory || tx.category;
      if (!spend[cat]) spend[cat] = { total: 0, count: 0 };
      spend[cat].total += tx.amount;
      spend[cat].count++;
    });
    return Object.entries(spend)
      .sort((a,b) => b[1].total - a[1].total)
      .map(([cat, data]) => ({ cat, ...data }));
  },
  totalFees(txs) {
    return txs.reduce((s,tx) => s + (tx.fee || 0), 0);
  },
  totalFuliza(txs) {
    return txs.filter(t => t.type === 'fuliza_borrow').reduce((s,t) => s + t.amount, 0);
  },
  totalSpent(txs) {
    return txs.filter(t => Utils.isExpense(t.type)).reduce((s,t) => s + t.amount, 0);
  },
  totalReceived(txs) {
    return txs.filter(t => Utils.isIncome(t.type)).reduce((s,t) => s + t.amount, 0);
  },
  categoryEffectiveTotal(txs, period) {
    const filtered = Utils.filterByPeriod(txs, period);
    return Utils.totalSpent(filtered.filter(t => t.category !== 'loans_fuliza' && t.category !== 'bank_transfers'));
  },
  el(id) { return document.getElementById(id); },
  setText(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; },
  html(id, val) { const e = document.getElementById(id); if(e) e.innerHTML = val; },

  greeting() {
    const hour = new Date().getHours();
    const period = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    const firstName = State.userProfile?.name?.trim().split(/\s+/)[0];
    return `Good ${period}${firstName ? `, ${firstName}` : ''}`;
  },

  topN(arr, keyFn, n = 5) {
    const map = {};
    arr.forEach(item => {
      const key = keyFn(item);
      if (!map[key]) map[key] = { key, amount: 0, count: 0 };
      map[key].amount += item.amount;
      map[key].count++;
    });
    return Object.values(map).sort((a,b) => b.amount - a.amount).slice(0, n);
  },

  pct(a, b) { return b === 0 ? 0 : Math.round((a / b) * 100); }
};

const Analytics = {
  expenseTxs(txs = State.transactions) {
    return txs.filter(t => Utils.isExpense(t.type));
  },

  merchantKey(tx) {
    return (tx.till || tx.paybill || tx.account || tx.name || 'Unknown')
      .toString()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .slice(0, 42) || 'unknown';
  },

  merchantLabel(tx) {
    return tx.name || tx.till || tx.paybill || tx.account || 'Unknown merchant';
  },

  merchants(txs = State.transactions, limit = 10) {
    const map = {};
    this.expenseTxs(txs).forEach(tx => {
      const key = this.merchantKey(tx);
      if (!map[key]) map[key] = { key, name: this.merchantLabel(tx), total: 0, count: 0, lastDate: tx.date, categories: {} };
      map[key].total += tx.amount;
      map[key].count += 1;
      if (new Date(tx.date) > new Date(map[key].lastDate)) map[key].lastDate = tx.date;
      const cat = tx.userCategory || tx.category || 'unknown';
      map[key].categories[cat] = (map[key].categories[cat] || 0) + tx.amount;
    });
    return Object.values(map)
      .map(m => ({ ...m, category: Object.entries(m.categories).sort((a,b) => b[1] - a[1])[0]?.[0] || 'unknown' }))
      .sort((a,b) => b.total - a.total)
      .slice(0, limit);
  },

  recurring(txs = State.transactions) {
    const byMerchant = {};
    this.expenseTxs(txs).forEach(tx => {
      const key = this.merchantKey(tx);
      if (!byMerchant[key]) byMerchant[key] = { key, name: this.merchantLabel(tx), txs: [], category: tx.userCategory || tx.category || 'unknown' };
      byMerchant[key].txs.push(tx);
    });
    return Object.values(byMerchant).flatMap(group => {
      const sorted = group.txs.sort((a,b) => new Date(a.date) - new Date(b.date));
      if (sorted.length < 2) return [];
      const gaps = [];
      for (let i = 1; i < sorted.length; i++) {
        gaps.push(Math.round((new Date(sorted[i].date) - new Date(sorted[i - 1].date)) / 86400000));
      }
      const monthlyLike = gaps.some(g => g >= 24 && g <= 38) || ['rent','utilities','tv_internet','bills','subscriptions'].includes(group.category);
      const weeklyLike = gaps.some(g => g >= 5 && g <= 9);
      if (!monthlyLike && !weeklyLike && sorted.length < 3) return [];
      const latest = sorted[sorted.length - 1];
      const avgAmt = sorted.reduce((s,t) => s + t.amount, 0) / sorted.length;
      const interval = monthlyLike ? 30 : 7;
      const nextDate = new Date(latest.date);
      nextDate.setDate(nextDate.getDate() + interval);
      return [{ ...group, avgAmt, count: sorted.length, lastDate: latest.date, nextDate: nextDate.toISOString(), interval }];
    }).sort((a,b) => new Date(a.nextDate) - new Date(b.nextDate));
  },

  anomalies(txs = State.transactions) {
    const expenses = this.expenseTxs(txs).sort((a,b) => new Date(b.date) - new Date(a.date));
    const merchants = {};
    const results = [];
    expenses.slice().reverse().forEach(tx => {
      const key = this.merchantKey(tx);
      const history = merchants[key] || [];
      const avg = history.length ? history.reduce((s,t) => s + t.amount, 0) / history.length : 0;
      if (!history.length) results.push({ tx, type: 'new', title: 'New merchant', detail: `${this.merchantLabel(tx)} appeared for the first time.` });
      else if (avg > 0 && tx.amount >= avg * 2.5 && tx.amount - avg > 500) results.push({ tx, type: 'high', title: 'Unusually high payment', detail: `${Utils.fmt(tx.amount)} is much higher than the usual ${Utils.fmt(avg)}.` });
      if (history.some(old => Math.abs(new Date(tx.date) - new Date(old.date)) < 15 * 60 * 1000 && Math.abs(old.amount - tx.amount) < 1)) {
        results.push({ tx, type: 'duplicate', title: 'Possible duplicate', detail: `${Utils.fmt(tx.amount)} repeated close together.` });
      }
      merchants[key] = [...history, tx].slice(-10);
    });
    return results.sort((a,b) => new Date(b.tx.date) - new Date(a.tx.date)).slice(0, 8);
  },

  calendarMonth(txs = State.transactions, date = new Date()) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const day = i + 1;
      const dayTx = txs.filter(tx => {
        const d = new Date(tx.date);
        return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
      });
      return {
        day,
        spent: Utils.totalSpent(dayTx),
        received: Utils.totalReceived(dayTx),
        count: dayTx.length,
      };
    });
  },

  reportCard(txs = Utils.filterByPeriod(State.transactions, 'jun')) {
    const spent = Utils.totalSpent(txs);
    const received = Utils.totalReceived(txs);
    const merchants = this.merchants(txs, 1);
    const categories = Utils.groupByCategory(txs);
    const anomalies = this.anomalies(txs);
    const recurring = this.recurring(txs);
    return {
      spent,
      received,
      fees: Utils.totalFees(txs),
      fuliza: Utils.totalFuliza(txs),
      topMerchant: merchants[0],
      topCategory: categories[0],
      anomalies: anomalies.length,
      recurring: recurring.length,
      recommendation: categories[0]
        ? `Watch ${CATEGORIES[categories[0].cat]?.label || 'your top category'}; it leads this period at ${Utils.fmt(categories[0].total)}.`
        : 'Sync M-Pesa messages to unlock recommendations.',
    };
  }
};

// ── TOAST ─────────────────────────────────────────────────
const Toast = {
  show(msg, duration = 2800) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.style.opacity = '1';
    t.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(Toast._timer);
    Toast._timer = setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateX(-50%) translateY(20px)';
    }, duration);
  }
};

// ── MODAL ─────────────────────────────────────────────────
const Modal = {
  open(id)  {
    document.getElementById(id).classList.add('open');
    requestAnimationFrame(() => window.lucide?.createIcons());
  },
  close(id) { document.getElementById(id).classList.remove('open'); },
  closeOnBackdrop(e, id) { if (e.target.id === id) Modal.close(id); }
};

// ── HAPTIC ────────────────────────────────────────────────
const Haptic = {
  // Light tap — use for each PIN digit keypress
  tap() {
    setTimeout(() => {
      const haptics = window.Capacitor?.Plugins?.Haptics;
      if (haptics?.impact) haptics.impact({ style: 'LIGHT' }).catch(() => navigator.vibrate?.(12));
      else navigator.vibrate?.(12);
    }, 0);
  },
  // Error pattern — use for wrong PIN, mismatch, etc.
  error() {
    const haptics = window.Capacitor?.Plugins?.Haptics;
    if (haptics?.notification) haptics.notification({ type: 'ERROR' }).catch(() => navigator.vibrate?.([70, 40, 70]));
    else navigator.vibrate?.([70, 40, 70]);
  },
  // Success — brief double-tap
  success() {
    const haptics = window.Capacitor?.Plugins?.Haptics;
    if (haptics?.notification) haptics.notification({ type: 'SUCCESS' }).catch(() => navigator.vibrate?.([20, 30, 20]));
    else navigator.vibrate?.([20, 30, 20]);
  },
};

const Auth = {
  tokenKey: 'mpesa_auth_token',
  pendingEmail: '',

  async request(path, options = {}) {
    const token = localStorage.getItem(this.tokenKey);
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${State.WORKER_URL}${path}`, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed');
    return data;
  },

  showLogin() {
    document.getElementById('onboarding').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
  },

  showPinRecovery() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('pin-recovery-screen').classList.remove('hidden');
    document.getElementById('recover-code-wrap').classList.add('hidden');
    document.getElementById('recover-newpin-wrap').classList.add('hidden');
    document.getElementById('recover-email').value = document.getElementById('login-email')?.value || '';
    document.getElementById('recover-code').value = '';
    document.getElementById('recover-new-pin').value = '';
  },

  hidePinRecovery() {
    document.getElementById('pin-recovery-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
  },

  async requestPinReset() {
    const email = document.getElementById('recover-email').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return Toast.show('Enter your account email');
    Utils.setBtnLoading('recover-send', true, 'Sending');
    try {
      await this.request('/request-pin-reset', { method: 'POST', body: JSON.stringify({ email }) });
      this.pendingEmail = email;
      document.getElementById('recover-code-wrap').classList.remove('hidden');
      document.getElementById('recover-newpin-wrap').classList.remove('hidden');
      Toast.show('Reset code sent');
    } catch (error) {
      Toast.show(error.message || 'Could not send reset code');
    } finally {
      Utils.setBtnLoading('recover-send', false);
    }
  },

  async completePinReset() {
    const email = document.getElementById('recover-email').value.trim();
    const code = document.getElementById('recover-code').value.trim();
    const newPin = document.getElementById('recover-new-pin').value.trim();
    if (!/^\d{6}$/.test(code)) return Toast.show('Enter the 6-digit code');
    if (!/^\d{4}$/.test(newPin)) return Toast.show('Enter a new 4-digit PIN');
    Utils.setBtnLoading('recover-complete', true, 'Updating');
    try {
      const data = await this.request('/complete-pin-reset', { method: 'POST', body: JSON.stringify({ email, code, newPin }) });
      localStorage.setItem(this.tokenKey, data.token);
      localStorage.setItem('mpesa_user_name', data.user.name);
      State.userProfile = data.user;
      document.getElementById('pin-recovery-screen').classList.add('hidden');
      await Onboarding._completeBoot();
      Toast.show('PIN reset complete');
    } catch (error) {
      Toast.show(error.message || 'Could not reset PIN');
    } finally {
      Utils.setBtnLoading('recover-complete', false);
    }
  },

  showWelcome() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('pin-recovery-screen')?.classList.add('hidden');
    document.getElementById('verification-screen').classList.add('hidden');
    document.getElementById('onboarding').classList.remove('hidden');
  },

  async login() {
    const email = document.getElementById('login-email').value.trim();
    const pin = document.getElementById('login-pin').value.trim();
    if (!email || !/^\d{4}$/.test(pin)) return Toast.show('Enter your email and 4-digit PIN');
    Utils.setBtnLoading('login-submit', true, 'Logging In');
    try {
      const data = await this.request('/login', { method: 'POST', body: JSON.stringify({ email, pin }) });
      localStorage.setItem(this.tokenKey, data.token);
      localStorage.setItem('mpesa_user_name', data.user.name);
      State.userProfile = data.user;
      document.getElementById('login-screen').classList.add('hidden');
      await Onboarding._completeBoot();
      Toast.show('Welcome back');
    } catch (error) {
      Toast.show(error.message || 'Login failed');
    } finally {
      Utils.setBtnLoading('login-submit', false);
    }
  },

  async verifyEmail() {
    const code = document.getElementById('verification-code').value.trim();
    if (!/^\d{6}$/.test(code)) return Toast.show('Enter the 6-digit code');
    Utils.setBtnLoading('verify-submit', true, 'Verifying');
    try {
      const data = await this.request('/verify-email', { method: 'POST', body: JSON.stringify({ email: this.pendingEmail, code }) });
      localStorage.setItem(this.tokenKey, data.token);
      localStorage.setItem('mpesa_user_name', Registration.name);
      State.userProfile = { name: Registration.name, email: this.pendingEmail };
      document.getElementById('verification-screen').classList.add('hidden');
      await Onboarding._completeBoot();
      Toast.show('Email confirmed');
    } catch (error) {
      Toast.show(error.message || 'Verification failed');
    } finally {
      Utils.setBtnLoading('verify-submit', false);
    }
  },

  async restore() {
    if (!localStorage.getItem(this.tokenKey)) return false;
    try {
      const data = await this.request('/me');
      State.userProfile = data.user;
      localStorage.setItem('mpesa_user_name', data.user.name);
      return true;
    } catch (error) {
      // Only logout if unauthorized. Ignore network errors to allow offline unlock.
      if (error.message === 'Unauthorized') {
        localStorage.removeItem(this.tokenKey);
        return false;
      }
      return true; // Proceed offline
    }
  },

  async revoke() {
    try { await this.request('/logout', { method: 'POST' }); } catch (_) { /* Clear the client token regardless. */ }
    localStorage.removeItem(this.tokenKey);
  },

  _logoutConfirmPending: false,

  _showUnlockMsg(text, isError = true) {
    const el = document.getElementById('unlock-msg');
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? 'var(--color-danger, #e53e3e)' : 'var(--color-muted)';
    el.style.opacity = '1';
    clearTimeout(this._unlockMsgTimer);
    if (isError) {
      this._unlockMsgTimer = setTimeout(() => { el.style.opacity = '0'; }, 3000);
    }
  },

  async logoutFromLockScreen() {
    await this._doLogout();
  },

  async _doLogout() {
    await Auth.revoke();
    localStorage.removeItem('mpesa_user_name');
    ['mpesa_onboarded', 'mpesa_mode', 'mpesa_user'].forEach(k => localStorage.removeItem(k));
    // Clear anti-flash attribute so onboarding shows immediately
    document.documentElement.removeAttribute('data-has-session');
    State.userProfile = null;
    Registration.name = Registration.email = Registration.pin = '';
    Registration._setupMode = false;
    App.navigate('dashboard');
    document.getElementById('app-shell').classList.add('hidden');
    ['registration-screen','pin-setup-screen','login-screen','unlock-screen','verification-screen']
      .forEach(id => document.getElementById(id).classList.add('hidden'));
    document.getElementById('onboarding').classList.remove('hidden');
    const n = document.getElementById('reg-name'); if (n) n.value = '';
    const e = document.getElementById('reg-email'); if (e) e.value = '';
    Toast.show('Logged out');
  },

  async unlockPin() {
    const pin = document.getElementById('unlock-pin').value.trim();
    if (!/^\d{4}$/.test(pin)) {
      Haptic.error();
      this._showUnlockMsg('Enter your 4-digit PIN.');
      return;
    }
    try {
      await this.request('/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) });
      Haptic.success();
      document.getElementById('unlock-screen').classList.add('hidden');
      document.getElementById('unlock-pin').value = '';
      await Onboarding._completeBoot();
    } catch (error) {
      Haptic.error();
      document.getElementById('unlock-pin').value = '';
      this._showUnlockMsg(error.message === 'Invalid PIN' ? 'Wrong PIN. Please try again.' : (error.message || 'Invalid PIN'));
    }
  },

  async unlockBiometric() {
    const bioPassed = await Settings.promptBiometric();
    if (bioPassed) {
      document.getElementById('unlock-screen').classList.add('hidden');
      await Onboarding._completeBoot();
    } else {
      Auth._showUnlockMsg('Biometric failed or cancelled');
    }
  }
};

// ── UNLOCK SCREEN ─────────────────────────────────────────
const UnlockScreen = {
  pin: '',

  type(num) {
    if (this.pin.length < 4) {
      this.pin += num;
      this._updateDots();
      Haptic.tap();
      if (this.pin.length === 4) {
        setTimeout(() => this._submit(), 120);
      }
    }
  },

  delete() {
    if (this.pin.length > 0) {
      this.pin = this.pin.slice(0, -1);
      this._updateDots();
      Haptic.tap();
    }
  },

  _updateDots() {
    const dots = document.getElementById('unlock-dots')?.children;
    if (!dots) return;
    for (let i = 0; i < 4; i++) {
      dots[i].style.background = i < this.pin.length ? 'var(--color-primary)' : 'transparent';
    }
  },

  _shake() {
    const dots = document.getElementById('unlock-dots');
    if (!dots) return;
    dots.classList.remove('pin-shake');
    // Force reflow to restart animation
    void dots.offsetWidth;
    dots.classList.add('pin-shake');
    setTimeout(() => dots.classList.remove('pin-shake'), 400);
  },

  reset() {
    this.pin = '';
    this._updateDots();
  },

  async _submit() {
    Auth._showUnlockMsg('Verifying...', false);
    // Disable pin pad while verifying
    const pinBtns = document.querySelectorAll('#unlock-screen .pin-btn');
    pinBtns.forEach(b => b.disabled = true);
    try {
      await Auth.request('/verify-pin', { method: 'POST', body: JSON.stringify({ pin: this.pin }) });
      Haptic.success();
      document.getElementById('unlock-screen').classList.add('hidden');
      this.reset();
      await Onboarding._completeBoot();
    } catch (error) {
      Haptic.error();
      this.reset();
      this._shake();
      Auth._showUnlockMsg('Wrong PIN. Try again.');
    } finally {
      pinBtns.forEach(b => b.disabled = false);
    }
  }
};

// ── ONBOARDING ────────────────────────────────────────────
const Onboarding = {
  startRegistration() {
    document.getElementById('onboarding').classList.add('hidden');
    
    // Request SMS permissions on Android
    SmsReader.init().catch(err => {
      console.warn('SMS permission not granted:', err);
      Toast.show('SMS permission needed to read M-Pesa messages');
    });
    
    // Start registration flow
    document.getElementById('registration-screen').classList.remove('hidden');
  },
  
  async _completeBoot() {
    localStorage.setItem('mpesa_onboarded', '1');
    document.documentElement.removeAttribute('data-has-session');

    const shell = document.getElementById('app-shell');
    shell.classList.remove('hidden');

    // Always use real mode
    State.transactions = SmsReader.loadCache();
    App.initShell();
    await SmsReader.init();
    App.renderAll();
  }
};

const Registration = {
  name: '',
  email: '',
  pin: '',
  _setupMode: false,

  submit() {
    const nameEl = document.getElementById('reg-name');
    const emailEl = document.getElementById('reg-email');
    if (!nameEl.value || !emailEl.value) {
      Toast.show('Please enter name and email');
      return;
    }
    this.name = nameEl.value;
    this.email = emailEl.value;

    document.getElementById('registration-screen').classList.add('hidden');
    
    // PIN setup is mandatory
    document.getElementById('pin-setup-screen').classList.remove('hidden');
    this._updatePinDots();
  },

  typePin(num) {
    if (this.pin.length < 4) {
      this.pin += num;
      this._updatePinDots();
      Haptic.tap();
      if (this.pin.length === 4) {
        setTimeout(() => this.confirmPin(), 200);
      }
    }
  },

  deletePin() {
    if (this.pin.length > 0) {
      this.pin = this.pin.slice(0, -1);
      this._updatePinDots();
      Haptic.tap();
    }
  },

  _updatePinDots() {
    const dots = document.getElementById('pin-setup-dots').children;
    for (let i = 0; i < 4; i++) {
      dots[i].style.background = i < this.pin.length ? 'var(--color-primary)' : 'transparent';
    }
  },

  async confirmPin() {
    const msgEl = document.getElementById('pin-setup-msg');
    const originalMsg = msgEl.innerHTML;
    msgEl.innerHTML = `<span style="display:inline-block;animation:spin 1s linear infinite;margin-right:8px;"><i data-lucide="loader-2" style="width:14px;height:14px;"></i></span> Creating your account...`;
    if (window.lucide) window.lucide.createIcons();
    const pinBtns = document.querySelectorAll('#pin-setup-screen .pin-btn');
    pinBtns.forEach(b => b.disabled = true);

    try {
      const data = await Auth.request('/register', {
        method: 'POST',
        body: JSON.stringify({ name: this.name, email: this.email, pin: this.pin })
      });
      Auth.pendingEmail = data.email;
      Utils.setText('verification-message', `Enter the six-digit code sent to ${data.email}.`);
      document.getElementById('verification-code').value = '';
      document.getElementById('pin-setup-screen').classList.add('hidden');
      document.getElementById('verification-screen').classList.remove('hidden');

      console.log('✅ User registered:', data);
      Toast.show('Verification code sent');
    } catch (error) {
      console.error('❌ Registration error:', error);
      Haptic.error();
      this.pin = '';
      this._updatePinDots();
      Toast.show(error.message || 'Registration failed');
    } finally {
      msgEl.innerHTML = originalMsg;
      pinBtns.forEach(b => b.disabled = false);
    }
  }
};

// ── SMS READER (Capacitor bridge) ─────────────────────────
const SmsReader = {
  cacheKey: 'mpesa_transactions_v1',

  loadCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(this.cacheKey) || '[]');
      return Array.isArray(cached) ? cached : [];
    } catch (_) {
      return [];
    }
  },

  saveCache() {
    try {
      const compact = State.transactions.map(({ raw, ...tx }) => tx);
      localStorage.setItem(this.cacheKey, JSON.stringify(compact));
    } catch (error) {
      console.warn('Could not cache transactions:', error);
    }
  },

  latestSmsTimestamp() {
    return State.transactions.reduce((latest, tx) => {
      const value = new Date(tx.smsDate || 0).getTime();
      return Number.isFinite(value) ? Math.max(latest, value) : latest;
    }, 0);
  },

  async init() {
    // Check if Capacitor is available (real Android)
    if (window.Capacitor && window.Capacitor.isNativePlatform()) {
      try {
        const { SmsReader: NativeSms } = Capacitor.Plugins;
        const perm = await NativeSms.requestPermission();
        if (perm.granted) {
          const after = this.latestSmsTimestamp();
          const result = await NativeSms.readMpesaSms({ months: 12, after });
          const parsed = MpesaParser.parseSmsArray(result.messages || [], State.customRules);
          const merged = new Map(State.transactions.map(tx => [tx.code || tx.id, tx]));
          parsed.forEach(tx => merged.set(tx.code || tx.id, tx));
          State.transactions = [...merged.values()].sort((a, b) => new Date(b.date) - new Date(a.date));
          this.saveCache();
          if (parsed.length === 0 && (result.messages?.length || 0) > 0 && State.transactions.length === 0) {
            Toast.show(`Found ${result.messages?.length || 0} M-Pesa SMS, but none could be parsed`);
          }
        } else {
          Toast.show('SMS permission denied. Enable it in Android settings.');
        }
      } catch(e) {
        console.error('SmsReader error:', e);
        Toast.show('Could not read M-Pesa SMS. Please try Sync SMS again.');
      }
    }
    // Apply any saved category overrides
    const overrides = JSON.parse(localStorage.getItem('cat_overrides') || '{}');
    State.transactions.forEach(tx => {
      if (overrides[tx.id]) tx.userCategory = overrides[tx.id];
    });
    return State.transactions.length;
  },

  async refresh() {
    if (window.Capacitor?.isNativePlatform()) {
      await this.init();
      App.renderAll();
      Toast.show('✅ Synced with latest M-Pesa messages');
    } else Toast.show('SMS sync is only available in the Android app');
  }
};

const PullToRefresh = {
  threshold: 72,
  maxPull: 104,
  startY: 0,
  distance: 0,
  tracking: false,
  refreshing: false,

  init() {
    document.querySelectorAll('.screen').forEach(screen => {
      if (screen.dataset.pullRefreshBound === '1') return;
      screen.dataset.pullRefreshBound = '1';

      screen.addEventListener('touchstart', event => {
        if (this.refreshing || screen.scrollTop > 0 || event.touches.length !== 1) return;
        this.startY = event.touches[0].clientY;
        this.distance = 0;
        this.tracking = true;
      }, { passive: true });

      screen.addEventListener('touchmove', event => {
        if (!this.tracking) return;
        const rawDistance = event.touches[0].clientY - this.startY;
        if (rawDistance <= 0 || screen.scrollTop > 0) {
          this.reset();
          return;
        }
        event.preventDefault();
        this.distance = Math.min(this.maxPull, rawDistance * 0.55);
        this.paint(this.distance);
      }, { passive: false });

      screen.addEventListener('touchend', () => {
        if (!this.tracking) return;
        const shouldRefresh = this.distance >= this.threshold;
        this.tracking = false;
        if (shouldRefresh) this.run();
        else this.hide();
      }, { passive: true });

      screen.addEventListener('touchcancel', () => this.reset(), { passive: true });
    });
    this.initialized = document.querySelectorAll('.screen[data-pull-refresh-bound="1"]').length > 0;
  },

  paint(distance) {
    const indicator = Utils.el('pull-refresh');
    if (!indicator) return;
    indicator.classList.add('dragging');
    indicator.style.opacity = String(Math.min(1, distance / 36));
    indicator.style.transform = `translate(-50%, ${distance - 52}px)`;
    Utils.setText('pull-refresh-label', 'Refresh');
  },

  async run() {
    if (this.refreshing) return;
    this.refreshing = true;
    const indicator = Utils.el('pull-refresh');
    indicator?.classList.remove('dragging');
    indicator?.classList.add('refreshing');
    if (indicator) {
      indicator.style.opacity = '';
      indicator.style.transform = '';
    }
    Utils.setText('pull-refresh-label', 'Refreshing M-Pesa...');

    try {
      const count = await SmsReader.init();
      App.renderAll();
      Toast.show(`Synced ${count || 0} M-Pesa transactions`);
    } finally {
      Utils.setText('pull-refresh-label', 'Updated');
      setTimeout(() => {
        this.refreshing = false;
        indicator?.classList.remove('refreshing');
        this.hide();
      }, 450);
    }
  },

  hide() {
    const indicator = Utils.el('pull-refresh');
    if (!indicator) return;
    indicator.classList.remove('dragging');
    indicator.style.opacity = '0';
    indicator.style.transform = 'translate(-50%, -52px)';
    Utils.setText('pull-refresh-label', 'Refresh');
    this.distance = 0;
  },

  reset() {
    this.tracking = false;
    this.hide();
  }
};

const App = {

  navigate(screen) {
    if (State.screen === screen) return;

    const old = document.getElementById('screen-' + State.screen);
    const nw  = document.getElementById('screen-' + screen);
    if (!old || !nw) return;

    old.classList.remove('active');
    old.classList.add('exit');
    setTimeout(() => old.classList.remove('exit'), 400);

    nw.classList.add('active');

    // Update nav
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const navEl = document.getElementById('nav-' + screen);
    if (navEl) navEl.classList.add('active');

    // Update header
    const titles = {
      dashboard:    [Utils.greeting(), 'Live M-Pesa'],
      transactions: ['Transactions',  'All M-Pesa activity'],
      categories:   ['Categories',    'Spending breakdown'],
      insights:     ['Insights',      'What your data says'],
      budgets:      ['Budgets',       'Track your limits'],
      subscriptions: ['Recurring',     'Bills and subscriptions'],
      reports:      ['Reports',       'Monthly summary'],
      settings:     ['Settings',      'Preferences & privacy']
    };
    const [title, sub] = titles[screen] || ['M-Pesa Tracker', ''];
    Utils.setText('header-title', title);
    Utils.setText('header-subtitle', sub);

    const searchBtn = document.getElementById('header-search-btn');
    if (searchBtn) searchBtn.style.display = screen === 'transactions' ? 'flex' : 'none';

    State.screen = screen;

    // Render screen on navigate
    switch(screen) {
      case 'dashboard':    Dashboard.render();    break;
      case 'transactions': Transactions.render(); break;
      case 'categories':   Categories.render();   break;
      case 'insights':     Insights.render();     break;
      case 'budgets':      Budgets.render();      break;
      case 'subscriptions':Subscriptions.render();break;
      case 'reports':      Reports.render();      break;
      case 'settings':     break;
    }

    // Scroll to top
    nw.scrollTo({ top: 0, behavior: 'smooth' });
  },

  toggleSearch() {
    if (State.screen !== 'transactions') {
      this.navigate('transactions');
    }
    setTimeout(() => document.getElementById('tx-search')?.focus(), 100);
  },

  togglePrivacy() {
    State.privacyMode = !State.privacyMode;
    const icon = document.getElementById('privacy-icon');
    if (icon) {
      icon.setAttribute('data-lucide', State.privacyMode ? 'eye' : 'eye-off');
      lucide.createIcons();
    }
    this.renderAll();
  },

  initShell() {
    // Load saved budgets
    const saved = localStorage.getItem('mpesa_budgets');
    State.budgets = saved ? JSON.parse(saved) : { ...DEFAULT_BUDGETS };

    // Load custom rules
    State.customRules = JSON.parse(localStorage.getItem('mpesa_custom_rules') || '[]');

    const savedDaily = localStorage.getItem('mpesa_daily_limit');
    if (savedDaily) State.dailyLimit = parseInt(savedDaily);

    // Init Lucide icons
    if (window.lucide) lucide.createIcons();

    Utils.setText('settings-profile-name', State.userProfile?.name || 'M-Pesa User');
    Utils.setText('settings-profile-email', State.userProfile?.email || 'Account');
    if (State.screen === 'dashboard') Utils.setText('header-title', Utils.greeting());

    // Render dashboard
    Dashboard.render();
  },

  renderAll() {
    const s = State.screen;
    switch(s) {
      case 'dashboard':    Dashboard.render();    break;
      case 'transactions': Transactions.render(); break;
      case 'categories':   Categories.render();   break;
      case 'insights':     Insights.render();     break;
      case 'budgets':      Budgets.render();      break;
      case 'subscriptions':Subscriptions.render();break;
      case 'reports':      Reports.render();      break;
    }
  }
};

// ── DASHBOARD ─────────────────────────────────────────────
const Dashboard = {
  render() {
    const txs = State.transactions;
    const now = new Date();

    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const monthTx = txs.filter(t => Utils.getMonth(t.date) === currentMonth.getMonth() && Utils.getYear(t.date) === currentMonth.getFullYear());
    const monthSpent    = Utils.totalSpent(monthTx);
    const monthReceived = Utils.totalReceived(monthTx);
    const monthFees     = Utils.totalFees(monthTx);
    const monthExpenses = monthTx.filter(tx => Utils.isExpense(tx.type));

    // Last TX balance
    const sorted = [...txs].sort((a,b) => new Date(b.date) - new Date(a.date));
    const lastBalance = sorted[0]?.balance || 0;

    // Today
    const todayTx = txs.filter(t => {
      const d = new Date(t.date);
      return d.toDateString() === now.toDateString();
    });
    const todaySpent  = Utils.totalSpent(todayTx);
    const todayCount  = todayTx.filter(t => Utils.isExpense(t.type)).length;

    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekTx = txs.filter(t => {
      const d = new Date(t.date);
      return d >= weekStart && d <= now;
    });
    const weekSpent = Utils.totalSpent(weekTx);
    const weekCount = weekTx.filter(t => Utils.isExpense(t.type)).length;

    // Prev month total for comparison
    const mayTx = txs.filter(t => Utils.getMonth(t.date) === previousMonth.getMonth() && Utils.getYear(t.date) === previousMonth.getFullYear());
    const maySpent = Utils.totalSpent(mayTx);
    const pctChange = maySpent > 0 ? Math.round(((monthSpent - maySpent) / maySpent) * 100) : 0;
    const dailyAverage = monthSpent / Math.max(1, now.getDate());
    const highestTx = monthExpenses.reduce((highest, tx) => !highest || tx.amount > highest.amount ? tx : highest, null);
    const netSpend = monthSpent - monthReceived;

    // Update hero
    Utils.setText('dash-month-spent', Utils.fmt(monthSpent));
    Utils.setText('dash-balance', Utils.fmt(lastBalance));

    // KPIs
    Utils.setText('kpi-today', Utils.fmt(todaySpent));
    Utils.setText('kpi-today-sub', todayCount + ' transaction' + (todayCount !== 1 ? 's' : ''));
    Utils.setText('kpi-week', Utils.fmt(weekSpent));
    Utils.setText('kpi-week-sub', weekCount + ' transactions');
    // Prefer useful, plain-language metrics over zero-value or ambiguous cards.
    Utils.setText('dash-month-sub', maySpent > 0
      ? `Compared to last month: ${pctChange === 0 ? 'unchanged' : `${Math.abs(pctChange)}% ${pctChange > 0 ? 'higher' : 'lower'}`}`
      : 'No spending data for last month');
    Utils.setText('dash-received-label', monthReceived > 0 ? 'Received' : 'Transactions');
    Utils.setText('dash-month-received', monthReceived > 0 ? Utils.fmt(monthReceived) : String(monthExpenses.length));
    Utils.setText('dash-net-label', netSpend >= 0 ? 'Net Spend' : 'Net Inflow');
    Utils.setText('dash-net', Utils.fmt(netSpend));
    Utils.setText('kpi-daily-average', Utils.fmt(dailyAverage));
    Utils.setText('kpi-highest', Utils.fmt(highestTx?.amount || 0));
    Utils.setText('kpi-highest-sub', highestTx?.name || 'No spending yet');

    // Insights
    this._renderInsights(monthTx, todaySpent, pctChange, monthFees, maySpent);

    // Top 2 categories
    const topCats = Utils.groupByCategory(monthTx).slice(0, 2);
    const catHtml = topCats.map(c => {
      const info = CATEGORIES[c.cat] || CATEGORIES.unknown;
      const pct = Utils.pct(c.total, monthSpent);
      return `
        <div class="cat-item" style="margin-bottom:var(--sp-2);">
          <div class="cat-dot" style="background:${info.color};"></div>
          <div class="cat-icon-wrap" style="background:${info.bg};color:${info.color};">${Utils.icon(info.icon,18)}</div>
          <div class="cat-info">
            <div class="cat-name">${info.label}</div>
            <div class="cat-tx-count">${c.count} transaction${c.count !== 1 ? 's' : ''}</div>
          </div>
          <div class="cat-right">
            <div class="cat-amount">${Utils.fmt(c.total)}</div>
            <div class="cat-pct">${pct}% of total</div>
          </div>
        </div>`;
    }).join('');
    Utils.html('dash-top-cats', catHtml || '<p style="color:var(--color-muted);font-size:14px;padding:0 16px;">No spending data yet.</p>');

    // Recent 5 transactions
    const recent = sorted.slice(0, 5);
    Utils.html('dash-recent-tx', recent.map(tx => this._txRow(tx)).join(''));

    // Re-init icons
    if (window.lucide) lucide.createIcons();
  },

  _renderInsights(monthTx, todaySpent, pctChange, fees, maySpent) {
    const topCat = Utils.groupByCategory(monthTx)[0];
    const topCatInfo = topCat ? CATEGORIES[topCat.cat] : null;
    const fulizaCount = monthTx.filter(t => t.type === 'fuliza_borrow').length;

    const cards = [
      {
        type: todaySpent > 3000 ? 'warning' : 'info',
        icon: 'bar-chart-2',
        text: `You have spent <strong>${Utils.fmt(todaySpent)}</strong> today${todaySpent > 3000 ? ' — above your daily average.' : '.'}`
      },
      {
        type: maySpent === 0 ? 'info' : pctChange > 20 ? 'danger' : pctChange > 0 ? 'warning' : 'success',
        icon: maySpent === 0 ? 'calendar' : pctChange > 0 ? 'trending-up' : 'trending-down',
        text: maySpent === 0
          ? 'No spending data is available for last month yet.'
          : pctChange !== 0
          ? `Your spending is <strong>${Math.abs(pctChange)}% ${pctChange > 0 ? 'higher' : 'lower'}</strong> than last month.`
          : 'Your spending matches last month exactly.'
      },
      {
        type: fees > 500 ? 'warning' : 'info',
        icon: 'credit-card',
        text: `You paid <strong>${Utils.fmt(fees)}</strong> in M-Pesa transaction fees this month.`
      },
      ...(topCatInfo ? [{
        type: 'info',
        icon: topCatInfo.icon,
        text: `Most of your money went to <strong>${topCatInfo.label}</strong> — <strong>${Utils.fmt(topCat.total)}</strong> spent so far.`
      }] : []),
      ...(fulizaCount > 0 ? [{
        type: 'warning',
        icon: 'refresh-cw',
        text: `You used Fuliza <strong>${fulizaCount} time${fulizaCount !== 1 ? 's' : ''}</strong> this month. Consider keeping a cash buffer.`
      }] : []),
      {
        type: 'success',
        icon: 'check-circle',
        text: `Your M-Pesa spending is <strong>fully tracked</strong>. ${State.transactions.length} transactions analyzed.`
      }
    ];

    Utils.html('dash-insights', cards.map(c => `
      <div class="insight-card ${c.type}">
        <div class="insight-icon">${Utils.icon(c.icon, 18)}</div>
        <div class="insight-text">${c.text}</div>
      </div>`).join(''));
  },

  _txRow(tx) {
    const cat = CATEGORIES[tx.userCategory || tx.category] || CATEGORIES.unknown;
    const isExp = Utils.isExpense(tx.type);
    const amtClass = isExp ? 'amount-out' : 'amount-in';
    const amtPrefix = isExp ? '-' : '+';
    return `
      <div class="tx-item" onclick="Transactions.showDetail('${tx.id}')">
        <div class="tx-avatar" style="background:${cat.bg};color:${cat.color};">${Utils.icon(cat.icon,20)}</div>
        <div class="tx-info">
          <div class="tx-name">${tx.name}</div>
          <div class="tx-meta">
            <span class="tx-type-label">${TRANSACTION_TYPES[tx.type]?.label || tx.type}</span>
            <span class="tx-time">${Utils.fmtTime(tx.date)}</span>
          </div>
        </div>
        <div class="tx-right">
          <div class="tx-amount ${amtClass}">${amtPrefix}${Utils.fmt(tx.amount)}</div>
          ${tx.balance ? `<div class="tx-balance">Bal: ${Utils.fmt(tx.balance)}</div>` : ''}
        </div>
      </div>`;
  }
};

// ── TRANSACTIONS ──────────────────────────────────────────
const Transactions = {
  render() {
    this._populateCategoryFilter();
    this._renderList();
  },

  filter(type) {
    State.txFilter = type;
    document.querySelectorAll('#tx-filter-chips .chip').forEach(c => {
      c.classList.toggle('active', c.dataset.filter === type);
    });
    this._renderList();
  },

  search(query) {
    State.txSearch = query.toLowerCase();
    this._renderList();
  },

  filterDate(period) {
    State.txDateFilter = period;
    this._renderList();
  },

  filterCategory(cat) {
    State.txCategoryFilter = cat;
    this._renderList();
  },

  filterAmount() {
    State.txAmountMin = document.getElementById('tx-min-amount')?.value || '';
    State.txAmountMax = document.getElementById('tx-max-amount')?.value || '';
    this._renderList();
  },

  clearAdvancedFilters() {
    State.txAmountMin = State.txAmountMax = '';
    State.txCategoryFilter = 'all';
    const min = document.getElementById('tx-min-amount');
    const max = document.getElementById('tx-max-amount');
    const cat = document.getElementById('tx-category-filter');
    if (min) min.value = '';
    if (max) max.value = '';
    if (cat) cat.value = 'all';
    this._renderList();
  },

  _populateCategoryFilter() {
    const select = document.getElementById('tx-category-filter');
    if (!select || select.dataset.ready === '1') return;
    select.innerHTML = '<option value="all">All categories</option>' + Object.entries(CATEGORIES)
      .filter(([key]) => !['unknown'].includes(key))
      .map(([key, cat]) => `<option value="${key}">${cat.label}</option>`)
      .join('');
    select.dataset.ready = '1';
  },

  _renderList() {
    let txs = [...State.transactions].sort((a,b) => new Date(b.date) - new Date(a.date));

    if (State.txFilter !== 'all') {
      txs = txs.filter(t => t.type === State.txFilter);
    }

    if (State.txSearch) {
      txs = txs.filter(t =>
        t.name.toLowerCase().includes(State.txSearch) ||
        (t.account || '').toLowerCase().includes(State.txSearch) ||
        (t.code || '').toLowerCase().includes(State.txSearch) ||
        (CATEGORIES[t.category]?.label || '').toLowerCase().includes(State.txSearch)
      );
    }

    if (State.txDateFilter !== 'all') {
      const now = new Date();
      txs = txs.filter(t => {
        const d = new Date(t.date);
        if (State.txDateFilter === 'this_month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        if (State.txDateFilter === 'last_month') {
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          return d.getMonth() === lastMonth.getMonth() && d.getFullYear() === lastMonth.getFullYear();
        }
        if (State.txDateFilter === 'this_year') return d.getFullYear() === now.getFullYear();
        return true;
      });
    }

    if (State.txCategoryFilter !== 'all') {
      txs = txs.filter(t => (t.userCategory || t.category) === State.txCategoryFilter);
    }

    const min = parseFloat(State.txAmountMin);
    const max = parseFloat(State.txAmountMax);
    if (!Number.isNaN(min)) txs = txs.filter(t => t.amount >= min);
    if (!Number.isNaN(max)) txs = txs.filter(t => t.amount <= max);

    if (txs.length === 0) {
      Utils.html('tx-list-container', `
        <div class="empty-state">
          <div class="empty-icon">🔍</div>
          <div class="empty-title">No transactions found</div>
          <div class="empty-desc">Try adjusting your search or filter.</div>
        </div>`);
      return;
    }

    // Group by date
    const groups = {};
    txs.forEach(tx => {
      const key = Utils.fmtDateGroup(tx.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(tx);
    });

    let html = '';
    for (const [dateLabel, group] of Object.entries(groups)) {
      html += `<div class="date-group-header">${dateLabel}</div>`;
      html += `<div class="tx-card">`;
      html += group.map(tx => Dashboard._txRow(tx)).join('');
      html += `</div>`;
    }

    Utils.html('tx-list-container', html);
    if (window.lucide) lucide.createIcons();
  },

  showDetail(id) {
    const tx = State.transactions.find(t => t.id === id);
    if (!tx) return;
    State.editingTxId = id;

    const cat = CATEGORIES[tx.userCategory || tx.category] || CATEGORIES.unknown;
    const isExp = Utils.isExpense(tx.type);
    const amtColor = isExp ? 'var(--color-danger)' : 'var(--color-success)';

    const html = `
      <div style="text-align:center;margin-bottom:var(--sp-5);">
        <div style="width:64px;height:64px;border-radius:var(--r-lg);background:${cat.bg};color:${cat.color};display:flex;align-items:center;justify-content:center;margin:0 auto var(--sp-3);">${Utils.icon(cat.icon,30)}</div>
        <div style="font-size:28px;font-weight:800;color:${amtColor};">${isExp?'-':'+'}${Utils.fmtFull(tx.amount)}</div>
        <div style="font-size:14px;color:var(--color-muted);margin-top:4px;">${tx.name}</div>
      </div>
      <div style="background:var(--color-surface-2);border-radius:var(--r-lg);overflow:hidden;margin-bottom:var(--sp-4);">
        ${[
          ['Transaction Code', tx.code || '—'],
          ['Type',             TRANSACTION_TYPES[tx.type]?.label || tx.type],
          ['Date',             Utils.fmtDate(tx.date)],
          ['Time',             Utils.fmtTime(tx.date)],
          ['Category',         cat.label],
          ['Fee',              tx.fee > 0 ? Utils.fmtFull(tx.fee) : 'Free'],
          ['Balance After',    tx.balance ? Utils.fmtFull(tx.balance) : '—'],
          ...(tx.account ? [['Account/Reference', tx.account]] : []),
          ...(tx.paybill ? [['Paybill No.',        tx.paybill]] : []),
          ...(tx.till    ? [['Till No.',           tx.till]]    : []),
          ...(tx.phone   ? [['Phone',              tx.phone]]   : []),
        ].map(([label, val]) => `
          <div style="display:flex;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--color-border-light);">
            <span style="font-size:13px;color:var(--color-muted);font-weight:500;">${label}</span>
            <span style="font-size:13px;font-weight:700;color:var(--color-dark);text-align:right;max-width:60%;">${val}</span>
          </div>`).join('')}
      </div>
      ${tx.raw ? `
      <details style="margin-bottom:var(--sp-4);">
        <summary style="font-size:12px;font-weight:700;color:var(--color-muted);cursor:pointer;padding:8px 0;">View Raw SMS</summary>
        <div style="font-size:11px;color:var(--color-text-2);background:var(--color-surface-2);border-radius:var(--r-sm);padding:12px;margin-top:8px;line-height:1.7;font-family:monospace;">${tx.raw}</div>
      </details>` : ''}
      <button class="btn btn-secondary btn-full" onclick="Transactions.editCategory('${id}')">✏️ Change Category</button>
    `;

    Utils.html('modal-tx-body', html);
    Modal.open('modal-tx-detail');
  },

  editCategory(id) {
    State.editingTxId = id;
    Modal.close('modal-tx-detail');
    setTimeout(() => {
      Categories.openEditModal(id);
    }, 300);
  }
};

// ── CATEGORIES ────────────────────────────────────────────
const Categories = {
  render() {
    const period = State.catPeriod;
    const txs = Utils.filterByPeriod(State.transactions, period);
    const spendTxs = txs.filter(t => Utils.isExpense(t.type) && t.type !== 'fuliza_repay' && t.category !== 'bank_transfers');
    const totalSpent = spendTxs.reduce((s,t) => s + t.amount, 0);

    Utils.setText('cat-total-amount', Utils.fmt(totalSpent));

    const grouped = Utils.groupByCategory(spendTxs);

    // Chart
    this._renderChart(grouped);

    // List
    const html = grouped.map(g => {
      const info = CATEGORIES[g.cat] || CATEGORIES.unknown;
      const pct  = Utils.pct(g.total, totalSpent);
      return `
        <div class="cat-item" onclick="Transactions.filter('${g.cat}'); App.navigate('transactions');">
          <div class="cat-dot" style="background:${info.color};"></div>
          <div class="cat-icon-wrap" style="background:${info.bg};color:${info.color};">${Utils.icon(info.icon,18)}</div>
          <div class="cat-info">
            <div class="cat-name">${info.label}</div>
            <div class="cat-tx-count">${g.count} transaction${g.count !== 1 ? 's' : ''}</div>
          </div>
          <div class="cat-right">
            <div class="cat-amount">${Utils.fmt(g.total)}</div>
            <div class="cat-pct">${pct}%</div>
          </div>
        </div>`;
    }).join('');

    Utils.html('cat-list', html || '<p style="padding:16px;color:var(--color-muted);font-size:14px;">No spending this period.</p>');
  },

  _renderChart(grouped) {
    const top = grouped.slice(0, 8);
    const labels = top.map(g => CATEGORIES[g.cat]?.label || g.cat);
    const data   = top.map(g => g.total);
    const colors = top.map(g => CATEGORIES[g.cat]?.color || '#757575');

    const canvas = document.getElementById('cat-donut-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (State.charts.donut) { State.charts.donut.destroy(); State.charts.donut = null; }

    State.charts.donut = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors, borderWidth: 3, borderColor: '#fff', hoverOffset: 8 }]
      },
      options: {
        cutout: '68%',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => `  ${Utils.fmt(ctx.raw)}  (${Utils.pct(ctx.raw, data.reduce((a,b)=>a+b,0))}%)`
            }
          }
        }
      }
    });
  },

  setPeriod(p) {
    State.catPeriod = p;
    ['jun','may','apr','all'].forEach(id => {
      const btn = document.getElementById('cat-period-' + id);
      if (btn) btn.classList.toggle('active', id === p);
    });
    this.render();
  },

  openEditModal(txId) {
    State.editingTxId = txId;
    const tx = State.transactions.find(t => t.id === txId);
    const current = tx?.userCategory || tx?.category;

    const grid = Object.entries(CATEGORIES).map(([key, info]) => `
      <div class="cat-grid-item ${key === current ? 'selected' : ''}"
           id="cat-grid-${key}" onclick="Categories._selectCatGrid('${key}')">
        <div class="cat-grid-icon" style="color:${info.color};display:flex;align-items:center;justify-content:center;height:24px;">${Utils.icon(info.icon,20)}</div>
        <div class="cat-grid-label">${info.label}</div>
      </div>`).join('');

    Utils.html('cat-edit-grid', grid);
    Modal.open('modal-cat-edit');
  },

  _selectCatGrid(key) {
    document.querySelectorAll('.cat-grid-item').forEach(el => el.classList.remove('selected'));
    document.getElementById('cat-grid-' + key)?.classList.add('selected');
    State.editingBudgetCat = key;
  },

  saveCategory() {
    if (!State.editingBudgetCat || !State.editingTxId) return;
    const tx = State.transactions.find(t => t.id === State.editingTxId);
    if (tx) {
      tx.userCategory = State.editingBudgetCat;
      // Persist override
      const overrides = JSON.parse(localStorage.getItem('cat_overrides') || '{}');
      overrides[State.editingTxId] = State.editingBudgetCat;
      localStorage.setItem('cat_overrides', JSON.stringify(overrides));
    }
    Modal.close('modal-cat-edit');
    Toast.show('✅ Category updated');
    this.render();
  }
};

// ── INSIGHTS ──────────────────────────────────────────────
const Insights = {
  render() {
    const junTx  = Utils.filterByPeriod(State.transactions, 'jun');
    const spendTx = junTx.filter(t => Utils.isExpense(t.type) && t.type !== 'fuliza_repay');
    const totalSpent    = Utils.totalSpent(junTx);
    const totalReceived = Utils.totalReceived(junTx);
    const fees          = Utils.totalFees(junTx);
    const fulizaTotal   = Utils.totalFuliza(junTx);
    const fulizaCount   = junTx.filter(t => t.type === 'fuliza_borrow').length;
    const cashOut       = junTx.filter(t => t.type === 'withdraw').reduce((s,t) => s+t.amount, 0);
    const cashCount     = junTx.filter(t => t.type === 'withdraw').length;
    const topCats       = Utils.groupByCategory(junTx);
    const topCat        = topCats[0];
    const secondCat     = topCats[1];

    // Plain English Summary
    const summary = `
      This month so far, you've spent <strong>${Utils.fmt(totalSpent)}</strong> and received <strong>${Utils.fmt(totalReceived)}</strong>.
      ${topCat ? `Most of your money went to <strong>${CATEGORIES[topCat.cat]?.label}</strong> (<strong>${Utils.fmt(topCat.total)}</strong>)` : ''}
      ${secondCat ? ` and <strong>${CATEGORIES[secondCat.cat]?.label}</strong> (<strong>${Utils.fmt(secondCat.total)}</strong>)` : ''}.
      You withdrew cash <strong>${cashCount} time${cashCount!==1?'s':''}</strong>, totalling <strong>${Utils.fmt(cashOut)}</strong>.
      ${fees > 0 ? `You paid <strong>${Utils.fmt(fees)}</strong> in M-Pesa transaction fees.` : ''}
      ${fulizaCount > 0 ? `You borrowed via Fuliza <strong>${fulizaCount} time${fulizaCount!==1?'s':''}</strong> this month.` : ''}
    `;
    Utils.html('insights-summary', summary);

    // Spending Trend Chart (daily for Jun)
    this._renderTrend();

    // Top categories
    const topCatHtml = topCats.slice(0,5).map((g, i) => {
      const info = CATEGORIES[g.cat] || CATEGORIES.unknown;
      const pct  = Utils.pct(g.total, totalSpent);
      return `
        <div style="display:flex;align-items:center;gap:12px;padding:12px 0;${i>0?'border-top:1px solid var(--color-border-light);':''}">
          <div style="width:32px;height:32px;border-radius:8px;background:${info.bg};color:${info.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">${Utils.icon(info.icon,16)}</div>
          <div style="flex:1;">
            <div style="font-size:14px;font-weight:600;color:var(--color-dark);">${info.label}</div>
            <div class="progress-wrap" style="margin-top:5px;height:5px;">
              <div class="progress-bar green" style="width:${pct}%;"></div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:14px;font-weight:800;color:var(--color-dark);">${Utils.fmt(g.total)}</div>
            <div style="font-size:11px;color:var(--color-muted);">${pct}%</div>
          </div>
        </div>`;
    }).join('');
    Utils.html('insights-top-cats', topCatHtml);

    // Top Recipients
    const outTx = junTx.filter(t => Utils.isExpense(t.type));
    const recipients = Utils.topN(outTx, t => t.name, 5);
    const recipHtml = recipients.map((r, i) => `
      <div class="recipient-row">
        <div class="recipient-rank">${i+1}</div>
        <div>
          <div class="recipient-name">${r.key}</div>
          <div class="recipient-count">${r.count} transaction${r.count!==1?'s':''}</div>
        </div>
        <div class="recipient-amount">${Utils.fmt(r.amount)}</div>
      </div>`).join('');
    Utils.html('insights-recipients', recipHtml);

    // Fees & Fuliza
    Utils.setText('ins-fees', Utils.fmt(fees));
    Utils.setText('ins-fees-sub', fees > 500 ? '⚠️ Higher than usual' : 'Within normal range');
    Utils.setText('ins-fuliza', Utils.fmt(fulizaTotal));
    Utils.setText('ins-fuliza-sub', fulizaCount + ' time' + (fulizaCount!==1?'s':'') + ' borrowed');

    // Cash Leakage
    const smallTx = spendTx.filter(t => t.amount < 1000);
    const smallTotal = smallTx.reduce((s,t) => s+t.amount, 0);
    const cashHtml = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:14px;font-weight:700;color:var(--color-dark);">Cash Withdrawals</div>
            <div style="font-size:12px;color:var(--color-muted);">${cashCount} withdrawals</div>
          </div>
          <div style="font-size:18px;font-weight:800;color:var(--color-danger);">${Utils.fmt(cashOut)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:14px;font-weight:700;color:var(--color-dark);">Small Payments (&lt;1,000)</div>
            <div style="font-size:12px;color:var(--color-muted);">${smallTx.length} transactions — add up fast</div>
          </div>
          <div style="font-size:18px;font-weight:800;color:var(--color-warning);">${Utils.fmt(smallTotal)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:14px;font-weight:700;color:var(--color-dark);">M-Pesa Fees</div>
            <div style="font-size:12px;color:var(--color-muted);">Money spent on transaction charges</div>
          </div>
          <div style="font-size:18px;font-weight:800;color:var(--color-danger);">${Utils.fmt(fees)}</div>
        </div>
      </div>`;
    Utils.html('insights-cash-leak', cashHtml);
    this._renderCalendar(junTx);
    this._renderMerchants(junTx);
    this._renderAnomalies(junTx);
    if (window.lucide) lucide.createIcons();
  },

  _renderCalendar(txs) {
    const days = Analytics.calendarMonth(txs);
    Utils.html('cash-calendar', days.map(d => `
      <div class="cash-day ${d.spent ? 'has-spend' : ''} ${d.received ? 'has-income' : ''}">
        <div class="cash-day-num">${d.day}</div>
        <div>
          ${d.spent ? `<div class="cash-day-amt" style="color:var(--color-danger);">-${Utils.fmt(d.spent).replace('KES ', '')}</div>` : ''}
          ${d.received ? `<div class="cash-day-amt" style="color:var(--color-success);">+${Utils.fmt(d.received).replace('KES ', '')}</div>` : ''}
        </div>
      </div>`).join(''));
  },

  _renderMerchants(txs) {
    const merchants = Analytics.merchants(txs, 6);
    Utils.html('merchant-insights', merchants.length ? merchants.map(m => {
      const info = CATEGORIES[m.category] || CATEGORIES.unknown;
      return `
        <div class="mini-row">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <div class="cat-icon-wrap" style="background:${info.bg};color:${info.color};flex-shrink:0;">${Utils.icon(info.icon,16)}</div>
            <div style="min-width:0;">
              <div class="mini-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name}</div>
              <div class="mini-sub">${m.count} payment${m.count !== 1 ? 's' : ''} · last ${Utils.fmtDate(m.lastDate)}</div>
            </div>
          </div>
          <div class="mini-amount">${Utils.fmt(m.total)}</div>
        </div>`;
    }).join('') : '<div class="mini-sub">No merchant spending found for this period.</div>');
  },

  _renderAnomalies(txs) {
    const anomalies = Analytics.anomalies(txs);
    Utils.html('anomaly-list', anomalies.length ? anomalies.map(a => `
      <div class="mini-row">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="risk-pill">${a.type}</span>
            <span class="mini-title">${a.title}</span>
          </div>
          <div class="mini-sub">${a.detail} · ${Utils.fmtDate(a.tx.date)}</div>
        </div>
        <div class="mini-amount">${Utils.fmt(a.tx.amount)}</div>
      </div>`).join('') : '<div class="mini-sub">No unusual spending patterns detected.</div>');
  },

  _renderTrend() {
    // Daily spending for Jun 1-22
    const days = Array.from({length: 22}, (_, i) => i + 1);
    const totals = days.map(day => {
      const dayTx = State.transactions.filter(t => {
        const d = new Date(t.date);
        return d.getDate() === day && d.getMonth() === 5 && d.getFullYear() === 2026 && Utils.isExpense(t.type);
      });
      return dayTx.reduce((s,t) => s+t.amount, 0);
    });

    const canvas = document.getElementById('trend-chart');
    if (!canvas) return;

    if (State.charts.trend) { State.charts.trend.destroy(); State.charts.trend = null; }

    State.charts.trend = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: days.map(d => d + ' Jun'),
        datasets: [{
          label: 'Daily Spending (KES)',
          data: totals,
          backgroundColor: totals.map(v => v > 10000 ? 'rgba(198,40,40,0.8)' : v > 5000 ? 'rgba(230,81,0,0.7)' : 'rgba(27,94,55,0.65)'),
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => '  ' + Utils.fmt(ctx.raw) } }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 9 }, color: '#7A9080', maxTicksLimit: 8 }
          },
          y: {
            grid: { color: 'rgba(0,0,0,0.04)' },
            ticks: {
              font: { size: 9 }, color: '#7A9080',
              callback: v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v
            }
          }
        }
      }
    });
  }
};

// ── BUDGETS ───────────────────────────────────────────────
const Budgets = {
  render() {
    const now = new Date();
    const currentMonthTxs = State.transactions.filter(t => {
      const d = new Date(t.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const byCat  = {};
    currentMonthTxs.filter(t => Utils.isExpense(t.type)).forEach(t => {
      const cat = t.userCategory || t.category;
      byCat[cat] = (byCat[cat] || 0) + t.amount;
    });

    // Alert banners
    const alerts = [];
    for (const [cat, budget] of Object.entries(State.budgets)) {
      const spent = byCat[cat] || 0;
      const pct   = Utils.pct(spent, budget.limit);
      if (pct >= 100) {
        const info = CATEGORIES[cat] || CATEGORIES.unknown;
        alerts.push({ type:'danger', icon:'alert-circle', title:`${info.label} budget exceeded!`,
          desc:`You spent ${Utils.fmt(spent)} of your ${Utils.fmt(budget.limit)} budget.` });
      } else if (pct >= 80) {
        const info = CATEGORIES[cat] || CATEGORIES.unknown;
        alerts.push({ type:'warning', icon:'alert-triangle', title:`${info.label} budget at ${pct}%`,
          desc:`You've used ${Utils.fmt(spent)} of ${Utils.fmt(budget.limit)}. Slow down!` });
      } else if (pct >= 50) {
        const info = CATEGORIES[cat] || CATEGORIES.unknown;
        alerts.push({ type:'info', icon:'gauge', title:`${info.label} budget halfway used`,
          desc:`You have ${Utils.fmt(Math.max(0, budget.limit - spent))} left this month.` });
      }
      const projected = spent / Math.max(1, now.getDate()) * new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      if (pct < 80 && projected > budget.limit * 1.08) {
        const info = CATEGORIES[cat] || CATEGORIES.unknown;
        alerts.push({ type:'warning', icon:'trending-up', title:`${info.label} may exceed budget`,
          desc:`At this pace you may spend about ${Utils.fmt(projected)} by month-end.` });
      }
    }

    Utils.html('budget-alerts', alerts.map(a => `
      <div class="alert-banner ${a.type}">
        <div class="alert-icon" style="display:flex;align-items:center;">${Utils.icon(a.icon,18)}</div>
        <div class="alert-content">
          <div class="alert-title">${a.title}</div>
          <div class="alert-desc">${a.desc}</div>
        </div>
      </div>`).join(''));

    // Budget cards
    const cards = Object.entries(State.budgets).map(([cat, budget]) => {
      const spent = byCat[cat] || 0;
      const pct   = Math.min(Utils.pct(spent, budget.limit), 100);
      const left  = budget.limit - spent;
      const info  = CATEGORIES[cat] || CATEGORIES.unknown;
      const barClass = pct >= 100 ? 'red' : pct >= 80 ? 'amber' : 'green';
      const leftColor = left >= 0 ? 'var(--color-success)' : 'var(--color-danger)';

      return `
        <div class="budget-card">
          <div class="budget-header">
            <div class="budget-name"><span class="budget-name-icon" style="display:inline-flex;align-items:center;color:${info.color};">${Utils.icon(info.icon,16)}</span>${info.label}</div>
            <button class="btn btn-sm btn-ghost" onclick="Budgets.editBudget('${cat}')" style="color:var(--color-muted);">Edit</button>
          </div>
          <div class="budget-amounts">
            <div class="budget-spent">${Utils.fmt(spent)}</div>
            <div class="budget-limit">of ${Utils.fmt(budget.limit)}</div>
          </div>
          <div class="progress-wrap">
            <div class="progress-bar ${barClass}" style="width:${pct}%;"></div>
          </div>
          <div style="margin-top:8px;display:flex;justify-content:space-between;">
            <span style="font-size:12px;color:var(--color-muted);">${pct}% used</span>
            <span class="budget-remaining" style="color:${leftColor};font-size:12px;font-weight:700;">
              ${left >= 0 ? Utils.fmt(left) + ' remaining' : Utils.fmt(Math.abs(left)) + ' over budget'}
            </span>
          </div>
        </div>`;
    }).join('');
    Utils.html('budget-cards', cards);

    // Daily limit
    const todayTx = State.transactions.filter(t => {
      const d = new Date(t.date);
      return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && Utils.isExpense(t.type);
    });
    const todaySpent = todayTx.reduce((s,t) => s+t.amount, 0);
    const dailyPct   = Math.min(Utils.pct(todaySpent, State.dailyLimit), 100);
    const dailyLeft  = State.dailyLimit - todaySpent;
    const dailyBarClass = dailyPct >= 100 ? 'red' : dailyPct >= 80 ? 'amber' : 'green';

    Utils.setText('daily-spent', Utils.fmt(todaySpent));
    Utils.setText('daily-limit-display', Utils.fmt(State.dailyLimit));
    Utils.setText('daily-remaining', dailyLeft >= 0
      ? Utils.fmt(dailyLeft) + ' remaining'
      : Utils.fmt(Math.abs(dailyLeft)) + ' over limit');
    const dp = document.getElementById('daily-progress');
    if (dp) { dp.style.width = dailyPct + '%'; dp.className = 'progress-bar ' + dailyBarClass; }

    // Tips
    const tips = [
      { icon:'lightbulb', text:'Paying bills via M-Pesa costs fees. Use bank standing orders where possible.' },
      { icon:'trending-up', text:`Your ${CATEGORIES[Utils.groupByCategory(Utils.filterByPeriod(State.transactions,'jun'))[0]?.cat]?.label || 'top'} spending is highest — set a monthly limit.` },
      { icon:'banknote', text:'Cash withdrawals can be harder to track. Consider paying directly via till or paybill.' },
      { icon:'refresh-cw', text:'Fuliza charges daily interest. Try to repay within the same day to minimize charges.' }
    ];
    Utils.html('budget-tips', tips.map(t => `
      <div class="insight-card info" style="margin-bottom:var(--sp-3);">
        <div class="insight-icon">${Utils.icon(t.icon, 18)}</div>
        <div class="insight-text">${t.text}</div>
      </div>`).join(''));
  },

  showAddModal() {
    State.editingBudgetCat = null;
    Utils.setText('budget-modal-title', 'Add Budget');
    const sel = document.getElementById('budget-cat-select');
    if (sel) {
      sel.innerHTML = Object.entries(CATEGORIES)
        .filter(([k]) => !['income','unknown','loans_fuliza'].includes(k))
        .map(([k,v]) => `<option value="${k}">${v.icon} ${v.label}</option>`).join('');
    }
    const inp = document.getElementById('budget-amount-input');
    if (inp) inp.value = '';
    Modal.open('modal-budget-add');
  },

  editBudget(cat) {
    State.editingBudgetCat = cat;
    Utils.setText('budget-modal-title', 'Edit Budget');
    const sel = document.getElementById('budget-cat-select');
    if (sel) {
      sel.innerHTML = `<option value="${cat}">${CATEGORIES[cat]?.icon} ${CATEGORIES[cat]?.label}</option>`;
      sel.disabled = true;
    }
    const inp = document.getElementById('budget-amount-input');
    if (inp) inp.value = State.budgets[cat]?.limit || '';
    Modal.open('modal-budget-add');
  },

  editDaily() {
    const v = prompt('Set your daily spending limit (KES):', State.dailyLimit);
    const n = parseInt(v);
    if (!isNaN(n) && n > 0) {
      State.dailyLimit = n;
      localStorage.setItem('mpesa_daily_limit', n);
      this.render();
      Toast.show('✅ Daily limit updated to ' + Utils.fmt(n));
    }
  },

  saveBudget() {
    const sel = document.getElementById('budget-cat-select');
    const inp = document.getElementById('budget-amount-input');
    const cat    = State.editingBudgetCat || sel?.value;
    const amount = parseInt(inp?.value);

    if (!cat || isNaN(amount) || amount <= 0) {
      Toast.show('⚠️ Please enter a valid amount');
      return;
    }

    State.budgets[cat] = { limit: amount, period: 'monthly' };
    localStorage.setItem('mpesa_budgets', JSON.stringify(State.budgets));

    const selEl = document.getElementById('budget-cat-select');
    if (selEl) selEl.disabled = false;
    State.editingBudgetCat = null;

    Modal.close('modal-budget-add');
    Toast.show('✅ Budget saved for ' + (CATEGORIES[cat]?.label || cat));
    this.render();
  }
};

// ── SUBSCRIPTIONS ─────────────────────────────────────────
const Subscriptions = {
  render() {
    const list = document.getElementById('subs-list');
    if (!list) return;

    const subs = Analytics.recurring(State.transactions);

    if (subs.length === 0) {
      list.innerHTML = `
        <div class="empty-state" style="margin-top:20px;">
          <div class="empty-icon" style="background:#E0F7FA;color:#00838F;">??</div>
          <div class="empty-title">No subscriptions found</div>
          <div class="empty-desc">We couldn't detect any recurring payments yet.</div>
        </div>`;
      return;
    }

    list.innerHTML = subs.map(sub => {
      const info = CATEGORIES[sub.category] || CATEGORIES.unknown;
      const nextDate = new Date(sub.nextDate);
      const isDueSoon = (nextDate - new Date()) / (1000 * 60 * 60 * 24) <= 5;
      
      return `
        <div class="tx-card" style="padding:16px;">
          <div class="tx-icon" style="background-color:${info.color}20;color:${info.color};">
            ${Utils.icon(info.icon, 20)}
          </div>
          <div class="tx-details">
            <div class="tx-title">${sub.name}</div>
            <div class="tx-date">${sub.interval === 7 ? 'Weekly' : 'Monthly'} · estimated next: ${Utils.fmtDate(nextDate.toISOString())}</div>
          </div>
          <div class="tx-amount" style="text-align:right;">
            <div style="font-weight:700;">~${Utils.fmt(sub.avgAmt)}</div>
            ${isDueSoon ? `<span style="font-size:11px;color:var(--color-danger);font-weight:600;display:inline-block;margin-top:4px;">Due Soon</span>` : ''}
          </div>
        </div>
      `;
    }).join('');
    
    lucide.createIcons();
  }
};

// ── REPORTS ───────────────────────────────────────────────
const Reports = {
  _period: 'jun',

  setPeriod(p) {
    this._period = p;
    ['jun','may','apr'].forEach(id => {
      const btn = document.getElementById('rpt-btn-' + id);
      if (btn) btn.classList.toggle('active', id === p);
    });
    this.render();
  },

  render() {
    const p   = this._period;
    const txs = Utils.filterByPeriod(State.transactions, p);
    
    const now = new Date();
    const getMonthLabel = (offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return d.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
    };
    const labels = { jun: getMonthLabel(0), may: getMonthLabel(1), apr: getMonthLabel(2) };
    
    // Also update UI buttons since they had hardcoded text in HTML
    Utils.setText('rpt-btn-jun', labels.jun);
    Utils.setText('rpt-btn-may', labels.may);
    Utils.setText('rpt-btn-apr', labels.apr);

    const totalSpent    = Utils.totalSpent(txs);
    const totalReceived = Utils.totalReceived(txs);
    const totalFees     = Utils.totalFees(txs);
    const fuliza        = Utils.totalFuliza(txs);
    const netMovement   = totalReceived - totalSpent;
    const txCount       = txs.length;
    const expenseCount  = txs.filter(t => Utils.isExpense(t.type)).length;

    Utils.setText('rpt-title', labels[p] + ' Report');

    const rl = (icon, label, color='') => `<span class="report-label" style="display:flex;align-items:center;gap:6px;">${Utils.icon(icon,14,color)}${label}</span>`;
    Utils.html('rpt-summary', `
      <div class="report-row">
        ${rl('arrow-down-circle','Total Received','var(--color-success)')}
        <span class="report-value amount-in">${Utils.fmt(totalReceived)}</span>
      </div>
      <div class="report-row">
        ${rl('arrow-up-right','Total Spent','var(--color-danger)')}
        <span class="report-value amount-out">${Utils.fmt(totalSpent)}</span>
      </div>
      <div class="report-row">
        ${rl('credit-card','M-Pesa Fees','var(--color-warning)')}
        <span class="report-value">${Utils.fmt(totalFees)}</span>
      </div>
      <div class="report-row">
        ${rl('refresh-cw','Fuliza Borrowed','var(--color-danger)')}
        <span class="report-value">${Utils.fmt(fuliza)}</span>
      </div>
      <div class="report-row">
        ${rl('list','Transactions','var(--color-muted)')}
        <span class="report-value">${txCount} total (${expenseCount} expenses)</span>
      </div>
      <div class="report-total-row">
        <span style="font-size:14px;font-weight:700;opacity:0.85;">Net Cash Movement</span>
        <span style="font-size:18px;font-weight:800;">${netMovement >= 0 ? '+' : ''}${Utils.fmt(netMovement)}</span>
      </div>`);

    const card = Analytics.reportCard(txs);
    Utils.html('rpt-card', `
      <div class="report-row">
        ${rl('store','Top Merchant','var(--color-info)')}
        <span class="report-value">${card.topMerchant ? `${card.topMerchant.name} · ${Utils.fmt(card.topMerchant.total)}` : 'None yet'}</span>
      </div>
      <div class="report-row">
        ${rl('repeat','Recurring Bills','var(--color-accent)')}
        <span class="report-value">${card.recurring} detected</span>
      </div>
      <div class="report-row">
        ${rl('alert-triangle','Anomalies','var(--color-warning)')}
        <span class="report-value">${card.anomalies} flagged</span>
      </div>
      <div class="report-total-row">
        <span style="font-size:14px;font-weight:700;opacity:0.85;">Recommendation</span>
        <span style="font-size:13px;font-weight:800;text-align:right;max-width:58%;">${card.recommendation}</span>
      </div>`);

    // Top categories
    const grouped = Utils.groupByCategory(txs);
    Utils.html('rpt-cats', grouped.slice(0,5).map((g,i) => {
      const info = CATEGORIES[g.cat] || CATEGORIES.unknown;
      return `
        <div class="recipient-row" style="${i===0?'border-top:none;':''}">
          <div style="width:28px;height:28px;border-radius:var(--r-sm);background:${info.bg};color:${info.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">${Utils.icon(info.icon,14)}</div>
          <div>
            <div class="recipient-name">${info.label}</div>
            <div class="recipient-count">${g.count} transactions</div>
          </div>
          <div class="recipient-amount">${Utils.fmt(g.total)}</div>
        </div>`;
    }).join(''));

    // Top recipients
    const outTx = txs.filter(t => Utils.isExpense(t.type));
    const recips = Utils.topN(outTx, t => t.name, 5);
    Utils.html('rpt-recipients', recips.map((r,i) => `
      <div class="recipient-row" style="${i===0?'border-top:none;':''}">
        <div class="recipient-rank">${i+1}</div>
        <div>
          <div class="recipient-name">${r.key}</div>
          <div class="recipient-count">${r.count} payment${r.count!==1?'s':''}</div>
        </div>
        <div class="recipient-amount">${Utils.fmt(r.amount)}</div>
      </div>`).join(''));

    // Report chart
    this._renderChart(txs, p);
  },

  _renderChart(txs, period) {
    let days, label;
    if (period === 'jun') { days = 22; label = d => d + ' Jun'; }
    else if (period === 'may') { days = 31; label = d => d + ' May'; }
    else { days = 30; label = d => d + ' Apr'; }

    const monthNum = { jun:5, may:4, apr:3 }[period];
    const totals = Array.from({length:days}, (_,i) => {
      const day = i + 1;
      return txs.filter(t => {
        const d = new Date(t.date);
        return d.getDate() === day && d.getMonth() === monthNum && Utils.isExpense(t.type);
      }).reduce((s,t) => s+t.amount, 0);
    });

    const canvas = document.getElementById('report-chart');
    if (!canvas) return;

    if (State.charts.report) { State.charts.report.destroy(); State.charts.report = null; }

    State.charts.report = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: Array.from({length:days}, (_,i) => label(i+1)),
        datasets: [{
          data: totals,
          backgroundColor: 'rgba(0,166,81,0.65)',
          borderRadius: 5,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => '  ' + Utils.fmt(ctx.raw) } } },
        scales: {
          x: { grid:{display:false}, ticks:{font:{size:9}, color:'#7A9080', maxTicksLimit:8} },
          y: { grid:{color:'rgba(0,0,0,0.04)'}, ticks:{ font:{size:9}, color:'#7A9080', callback: v => v>=1000?(v/1000).toFixed(0)+'k':v } }
        }
      }
    });
  },

  exportCSV() {
    const period = this._period;
    const txs    = Utils.filterByPeriod(State.transactions, period);
    
    const now = new Date();
    const getMonthLabel = (offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return d.toLocaleDateString('en-KE', { month: 'short', year: 'numeric' }).replace(' ', '_');
    };
    const labels = { jun: getMonthLabel(0), may: getMonthLabel(1), apr: getMonthLabel(2), all: 'All_Time' };

    const headers = ['Code','Date','Time','Type','Name','Amount','Fee','Balance','Category'];
    const rows    = txs.map(tx => [
      tx.code || '',
      Utils.fmtDate(tx.date),
      Utils.fmtTime(tx.date),
      TRANSACTION_TYPES[tx.type]?.label || tx.type,
      '"' + tx.name.replace(/"/g,'""') + '"',
      tx.amount,
      tx.fee || 0,
      tx.balance || '',
      CATEGORIES[tx.userCategory || tx.category]?.label || tx.category
    ]);

    const csv   = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob  = new Blob([csv], { type:'text/csv' });
    const url   = URL.createObjectURL(blob);
    const a     = document.createElement('a');
    a.href = url; a.download = 'mpesa_tracker_' + labels[period] + '.csv';
    a.click(); URL.revokeObjectURL(url);
    Toast.show('CSV downloaded');
  },

  exportPDF() {
    // In a real app, use jsPDF or print the report screen
    window.print();
    Toast.show('Use "Save as PDF" in the print dialog');
  }
};

// ── SETTINGS ──────────────────────────────────────────────
const Settings = {
  toggle(key, value) {
    State.settings[key] = value;
  },

  manageRules() {
    this.renderRules();
    
    // Populate category dropdown
    const select = document.getElementById('rule-cat-select');
    if (select && select.children.length === 0) {
      select.innerHTML = Object.entries(CATEGORIES).map(([key, cat]) => 
        `<option value="${key}">${cat.label}</option>`
      ).join('');
    }
    
    Modal.open('modal-rules-edit');
  },

  renderRules() {
    const list = document.getElementById('rules-list');
    if (!list) return;
    if (State.customRules.length === 0) {
      list.innerHTML = '<div style="font-size:13px;color:var(--color-muted);text-align:center;padding:12px;">No custom rules yet.</div>';
      return;
    }
    list.innerHTML = State.customRules.map((rule, idx) => `
      <div style="display:flex;align-items:center;justify-content:space-between;background:var(--color-bg);padding:12px;border-radius:8px;margin-bottom:8px;">
        <div>
          <div style="font-weight:600;font-size:14px;">"${rule.keyword}"</div>
          <div style="font-size:12px;color:var(--color-muted);">${rule.match || 'any'}${rule.minAmount ? ` · min ${Utils.fmt(rule.minAmount)}` : ''} · ${CATEGORIES[rule.cat]?.label || rule.cat}</div>
        </div>
        <button class="icon-btn" onclick="Settings.removeRule(${idx})">
          <i data-lucide="trash-2" style="width:16px;height:16px;color:var(--color-danger);"></i>
        </button>
      </div>
    `).join('');
    lucide.createIcons();
  },

  addRule() {
    const input = document.getElementById('rule-keyword-input');
    const select = document.getElementById('rule-cat-select');
    const matchSelect = document.getElementById('rule-match-select');
    const minInput = document.getElementById('rule-min-amount-input');
    const keyword = input.value.trim().toLowerCase();
    const cat = select.value;
    const minAmount = parseFloat(minInput?.value || '');
    if (!keyword) return Toast.show('Please enter a keyword');
    
    State.customRules.push({ keyword, cat, match: matchSelect?.value || 'any', minAmount: Number.isNaN(minAmount) ? 0 : minAmount });
    localStorage.setItem('mpesa_custom_rules', JSON.stringify(State.customRules));
    
    input.value = '';
    if (minInput) minInput.value = '';
    this.renderRules();
    Toast.show('Rule added');
    
    // Re-categorize all transactions
    if (State.transactions && window.MpesaParser) {
      State.transactions.forEach(tx => {
        // Only re-categorize if user hasn't explicitly overridden it
        if (!tx.userCategory) {
          tx.category = MpesaParser.categorize(tx.type, tx.name, tx.account, State.customRules, tx.amount, tx.raw);
        }
      });
      App.renderAll();
    }
  },

  removeRule(idx) {
    State.customRules.splice(idx, 1);
    localStorage.setItem('mpesa_custom_rules', JSON.stringify(State.customRules));
    this.renderRules();
    Toast.show('Rule removed');
    
    // Re-categorize all transactions
    if (State.transactions && window.MpesaParser) {
      State.transactions.forEach(tx => {
        if (!tx.userCategory) {
          tx.category = MpesaParser.categorize(tx.type, tx.name, tx.account, State.customRules, tx.amount, tx.raw);
        }
      });
      App.renderAll();
    }
  },



  syncSms() {
    SmsReader.refresh();
  },

  exportData() {
    Reports._period = 'all';
    Reports.exportCSV();
  },

  backupData() {
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions: State.transactions,
      budgets: State.budgets,
      customRules: State.customRules,
      dailyLimit: State.dailyLimit,
      categoryOverrides: JSON.parse(localStorage.getItem('cat_overrides') || '{}'),
      settings: State.settings,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mpesa_tracker_backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.show('Backup downloaded');
    setTimeout(() => document.getElementById('backup-file-input')?.click(), 600);
  },

  restoreData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.transactions)) throw new Error('Invalid backup file');
        State.transactions = data.transactions;
        State.budgets = data.budgets || { ...DEFAULT_BUDGETS };
        State.customRules = data.customRules || [];
        State.dailyLimit = data.dailyLimit || State.dailyLimit;
        State.settings = data.settings || State.settings;
        localStorage.setItem(SmsReader.cacheKey, JSON.stringify(State.transactions));
        localStorage.setItem('mpesa_budgets', JSON.stringify(State.budgets));
        localStorage.setItem('mpesa_custom_rules', JSON.stringify(State.customRules));
        localStorage.setItem('mpesa_daily_limit', String(State.dailyLimit));
        localStorage.setItem('cat_overrides', JSON.stringify(data.categoryOverrides || {}));
        App.renderAll();
        Toast.show('Backup restored');
      } catch (error) {
        Toast.show(error.message || 'Could not restore backup');
      } finally {
        const input = document.getElementById('backup-file-input');
        if (input) input.value = '';
      }
    };
    reader.readAsText(file);
  },

  deleteData() {
    if (confirm('Delete all stored data? This cannot be undone.')) {
      ['mpesa_transactions_v1', 'mpesa_budgets', 'mpesa_custom_rules', 'mpesa_daily_limit', 'cat_overrides']
        .forEach(key => localStorage.removeItem(key));
      State.transactions = [];
      State.budgets = { ...DEFAULT_BUDGETS };
      State.customRules = [];
      App.renderAll();
      Toast.show('🗑️ All data deleted');
    }
  },

  showPrivacy() {
    Toast.show('Your data never leaves your phone. We promise. 🔒');
  },

  managePermissions() {
    if (window.Capacitor?.isNativePlatform()) {
      Toast.show('Opening Android settings...');
    } else {
      Toast.show('Permission management is only available on Android');
    }
  },

  // ── BIOMETRIC LOGIN ──────────────────────────────────────
  async toggleBiometric(enabled) {
    if (enabled && window.Capacitor?.isNativePlatform()) {
      try {
        const result = await window.Capacitor.Plugins.NativeBiometric.isAvailable();
        if (result.isAvailable) {
          localStorage.setItem('mpesa_biometric', 'true');
          State.biometricLock = true;
          Toast.show('✅ Biometric login enabled');
          return;
        }
      } catch (e) {
        console.error(e);
      }
      Toast.show('❌ Biometrics not available on this device');
      document.getElementById('toggle-biometric').checked = false;
    } else if (enabled) {
      Toast.show('Biometrics only available on native app');
      document.getElementById('toggle-biometric').checked = false;
    } else {
      localStorage.removeItem('mpesa_biometric');
      State.biometricLock = false;
      Toast.show('Biometric login disabled');
    }
  },

  async promptBiometric() {
    if (!window.Capacitor?.isNativePlatform()) return false;
    try {
      const result = await window.Capacitor.Plugins.NativeBiometric.verifyIdentity({
        reason: 'Authenticate to open M-Pesa Tracker',
        title: 'Unlock App',
      });
      return result.verified;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  // ── CHANGE ACCOUNT PIN ───────────────────────────────────
  accountPinInput: '',
  accountPinStep: 'new', // 'new' | 'confirm'
  newAccountPin: '',

  async openAccountPinChange() {
    this.accountPinInput = '';
    this.accountPinStep = 'new';
    this.newAccountPin = '';
    document.getElementById('account-pin-screen').classList.remove('hidden');
    document.getElementById('accountpin-code-section').classList.add('hidden');
    document.getElementById('accountpin-keypad').classList.remove('hidden');
    document.getElementById('accountpin-dots').classList.remove('hidden');
    document.getElementById('accountpin-title').textContent = 'Enter New PIN';
    document.getElementById('accountpin-msg').textContent = 'Create your new 4-digit PIN.';
    this._updateAccountPinDots();
  },

  closeAccountPinChange() {
    document.getElementById('account-pin-screen').classList.add('hidden');
    this.accountPinInput = '';
  },

  typeAccountPinKey(num) {
    if (this.accountPinInput.length < 4) {
      this.accountPinInput += num;
      this._updateAccountPinDots();
      if (this.accountPinInput.length === 4) {
        setTimeout(() => this._processAccountPinStep(), 200);
      }
    }
  },

  deleteAccountPinKey() {
    if (this.accountPinInput.length > 0) {
      this.accountPinInput = this.accountPinInput.slice(0, -1);
      this._updateAccountPinDots();
    }
  },

  _updateAccountPinDots() {
    const dots = document.getElementById('accountpin-dots').children;
    for (let i = 0; i < 4; i++) {
      dots[i].style.background = i < this.accountPinInput.length ? 'var(--color-primary)' : 'transparent';
    }
  },

  async _processAccountPinStep() {
    if (this.accountPinStep === 'new') {
      this.newAccountPin = this.accountPinInput;
      this.accountPinStep = 'confirm';
      this.accountPinInput = '';
      document.getElementById('accountpin-title').textContent = 'Confirm New PIN';
      document.getElementById('accountpin-msg').textContent = 'Re-enter your new PIN to confirm.';
      this._updateAccountPinDots();
    } else if (this.accountPinStep === 'confirm') {
      if (this.accountPinInput !== this.newAccountPin) {
        Toast.show('❌ PINs do not match');
        this.accountPinStep = 'new';
        this.accountPinInput = '';
        document.getElementById('accountpin-title').textContent = 'Enter New PIN';
        document.getElementById('accountpin-msg').textContent = 'Create your new 4-digit PIN.';
        this._updateAccountPinDots();
        return;
      }
      
      // Request email verification code
      Toast.show('Sending verification code...');
      try {
        const res = await fetch(State.WORKER_URL + '/request-pin-change', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token') }
        });
        if (!res.ok) throw new Error((await res.json()).error);
        
        document.getElementById('accountpin-keypad').classList.add('hidden');
        document.getElementById('accountpin-dots').classList.add('hidden');
        document.getElementById('accountpin-title').textContent = 'Verify Email';
        document.getElementById('accountpin-msg').textContent = 'Enter the 6-digit code sent to your email.';
        document.getElementById('accountpin-code-section').classList.remove('hidden');
        document.getElementById('accountpin-code').value = '';
        Toast.show('Code sent to your email');
      } catch (err) {
        Toast.show('❌ ' + err.message);
        this.closeAccountPinChange();
      }
    }
  },

  async submitPinChange() {
    const code = document.getElementById('accountpin-code').value.trim();
    if (code.length !== 6) return Toast.show('Enter the 6-digit code');
    
    const btn = document.getElementById('btn-submit-pin');
    btn.disabled = true;
    btn.textContent = 'Updating...';
    
    try {
      const res = await fetch(State.WORKER_URL + '/change-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token')
        },
        body: JSON.stringify({ code, newPin: this.newAccountPin })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      Toast.show('✅ Account PIN updated successfully');
      this.closeAccountPinChange();
    } catch (err) {
      Toast.show('❌ ' + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Change PIN';
    }
  },

  // ── ACTIVE SESSIONS ──────────────────────────────────────
  async showSessions() {
    document.getElementById('sessions-screen').classList.remove('hidden');
    const list = document.getElementById('sessions-list');
    list.innerHTML = '<div style="text-align:center;padding:24px;"><i data-lucide="loader" class="spin"></i> Loading sessions...</div>';
    if (window.lucide) lucide.createIcons();

    try {
      const res = await fetch(State.WORKER_URL + '/sessions', {
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token') }
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const data = await res.json();
      
      list.innerHTML = data.sessions.map(s => `
        <div style="background:var(--color-surface);border-radius:12px;padding:16px;display:flex;align-items:center;justify-content:space-between;box-shadow:var(--shadow-sm);">
          <div>
            <div style="font-weight:700;font-size:15px;color:var(--color-dark);display:flex;align-items:center;gap:8px;">
              ${s.is_current ? '<span style="background:var(--color-success);color:white;font-size:10px;padding:2px 6px;border-radius:4px;text-transform:uppercase;">Current</span>' : '<i data-lucide="smartphone" style="width:16px;height:16px;color:var(--color-muted);"></i>'}
              Session
            </div>
            <div style="font-size:12px;color:var(--color-muted);margin-top:4px;">
              Created: ${new Date(s.created_at).toLocaleString()}
            </div>
          </div>
          ${!s.is_current ? `<button class="icon-btn" onclick="Settings.revokeSession(${s.id})" style="color:var(--color-danger);background:#FFEBEE;border-radius:8px;padding:8px;"><i data-lucide="trash-2" style="width:18px;height:18px;"></i></button>` : ''}
        </div>
      `).join('');
      if (window.lucide) lucide.createIcons();
    } catch (err) {
      list.innerHTML = `<div style="text-align:center;padding:24px;color:var(--color-danger);">Failed to load sessions: ${err.message}</div>`;
    }
  },

  closeSessions() {
    document.getElementById('sessions-screen').classList.add('hidden');
  },

  async revokeSession(id) {
    if (!confirm('Log out this device?')) return;
    try {
      const res = await fetch(State.WORKER_URL + '/sessions/' + id, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token') }
      });
      if (!res.ok) throw new Error('Failed to revoke session');
      Toast.show('✅ Session revoked');
      this.showSessions();
    } catch (err) {
      Toast.show('❌ ' + err.message);
    }
  },

  async revokeAllSessions() {
    if (!confirm('Log out all other devices?')) return;
    try {
      const res = await fetch(State.WORKER_URL + '/sessions', {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token') }
      });
      if (!res.ok) throw new Error('Failed to revoke sessions');
      Toast.show('✅ All other sessions revoked');
      this.showSessions();
    } catch (err) {
      Toast.show('❌ ' + err.message);
    }
  },

  // ── DELETE ACCOUNT ───────────────────────────────────────
  deleteAccount() {
    document.getElementById('delete-account-pin').value = '';
    Modal.open('modal-delete-account');
  },

  async confirmDeleteAccount() {
    const pin = document.getElementById('delete-account-pin').value;
    if (pin.length !== 4) return Toast.show('Enter your 4-digit PIN');
    
    const btn = document.querySelector('#modal-delete-account .btn-primary');
    btn.disabled = true;
    btn.textContent = 'Deleting...';
    
    try {
      const res = await fetch(State.WORKER_URL + '/account', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('mpesa_auth_token')
        },
        body: JSON.stringify({ pin })
      });
      
      if (!res.ok) throw new Error((await res.json()).error);
      
      Toast.show('Account deleted permanently');
      
      // Wipe everything
      localStorage.clear();
      State.transactions = [];
      State.budgets = {};
      State.customRules = [];
      State.userProfile = null;
      Registration.name = '';
      Registration.email = '';
      Registration.pin = '';
      Registration._setupMode = false;
      
      Modal.close('modal-delete-account');
      App.navigate('dashboard');
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('onboarding').classList.remove('hidden');
    } catch (err) {
      Toast.show('❌ ' + err.message);
      btn.disabled = false;
      btn.textContent = 'Permanently Delete';
    }
  },

  _logoutSettingsPending: false,
  async logout() {
    // confirm() is blocked in Capacitor WebView — use two-tap pattern
    if (!this._logoutSettingsPending) {
      this._logoutSettingsPending = true;
      Toast.show('Tap again to log out. Your data stays on this device.', 3000);
      setTimeout(() => { this._logoutSettingsPending = false; }, 3500);
      return;
    }
    this._logoutSettingsPending = false;
    await Auth._doLogout();
  }
};

// ── INIT ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  if (window.lucide) lucide.createIcons();

  const hasToken = !!localStorage.getItem(Auth.tokenKey);

  if (hasToken) {
    // Immediately show the unlock screen — no waiting for a network call
    document.getElementById('onboarding').classList.add('hidden');
    document.getElementById('unlock-screen').classList.remove('hidden');

    const storedName = localStorage.getItem('mpesa_user_name') || 'there';
    Utils.setText('unlock-greeting', `Welcome back, ${storedName.split(' ')[0]}`);

    State.biometricLock = localStorage.getItem('mpesa_biometric') === 'true';
    if (window.Capacitor && window.Capacitor.Plugins?.NativeBiometric && State.biometricLock) {
      document.getElementById('unlock-biometric-btn').classList.remove('hidden');
      setTimeout(() => Auth.unlockBiometric(), 300);
    }

    // Validate token in background (refreshes userProfile if online)
    Auth.restore(); // Best-effort: updates name/profile if server reachable
  } else {
    localStorage.removeItem('mpesa_onboarded');
    document.getElementById('onboarding').classList.remove('hidden');
  }

  PullToRefresh.init();

  // Haptic tap on every digit typed into PIN text inputs
  ['unlock-pin', 'login-pin'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => Haptic.tap());
  });
});
