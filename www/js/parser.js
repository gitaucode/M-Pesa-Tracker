// ============================================================
// M-PESA TRACKER — parser.js
// Parses real M-Pesa SMS messages into structured transactions
// ============================================================

const MpesaParser = (() => {

  // Regex patterns for each M-Pesa transaction type
  const PATTERNS = {

    receive_money: /^([A-Z0-9]+)\s+Confirmed\.\s*(?:You have\s+)?KES\s*([\d,]+\.?\d*)\s*received\s+from\s+([A-Z\s]+)\s+([\d+]+)\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.?\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\./i,

    send_money: /^([A-Z0-9]+)\s+Confirmed\.\s*You have sent\s*KES\s*([\d,]+\.?\d*)\s*to\s+([A-Z\s]+)\s+([\d+]+)\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\..*?Transaction cost,\s*KES\s*([\d,]+\.?\d*)/i,

    buy_goods: /^([A-Z0-9]+)\s+Confirmed\.\s*KES\s*([\d,]+\.?\d*)\s*paid to\s+([A-Z\s&'\-\.]+)\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\./i,

    paybill: /^([A-Z0-9]+)\s+Confirmed\.\s*KES\s*([\d,]+\.?\d*)\s*paid to\s+([A-Z\s&'\-\.]+)\.\s*Account Number\s+([A-Z0-9\-]+)\.\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\.(?:.*?Transaction cost,\s*KES\s*([\d,]+\.?\d*))?/i,

    withdraw: /^([A-Z0-9]+)\s+Confirmed\.\s*You have withdrawn\s*KES\s*([\d,]+\.?\d*)\s*from Agent\s+([A-Z\s]+)\s+(\d+)\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\..*?Transaction cost,\s*KES\s*([\d,]+\.?\d*)/i,

    airtime: /^([A-Z0-9]+)\s+Confirmed\.\s*You bought\s*KES\s*([\d,]+\.?\d*)\s*of airtime\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\.\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)\./i,

    fuliza_borrow: /Your Fuliza M-PESA limit is\s*KES\s*([\d,]+\.?\d*)\.\s*You have used\s*KES\s*([\d,]+\.?\d*)\.\s*Repayment\s*KES\s*([\d,]+\.?\d*)\s*will be made within\s*(\d+)\s*days/i,

    fuliza_repay: /^([A-Z0-9]+)\s+Confirmed\.\s*Your Fuliza M-PESA repayment of\s*KES\s*([\d,]+\.?\d*)\s*was successful\s*on\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)/i,

    reversal: /^([A-Z0-9]+)\s+Confirmed\.\s*You have received\s*KES\s*([\d,]+\.?\d*)\s*from REVERSAL\s*on\s+(\d+\/\d+\/\d+)/i,

    deposit: /^([A-Z0-9]+)\s+Confirmed\.\s*(?:(?:You have\s+)?(?:KES\s*([\d,]+\.?\d*)\s*deposited to your M-PESA(?:\s+account)?|deposited\s+KES\s*([\d,]+\.?\d*)\s+to your M-PESA(?:\s+account)?)\s*on\s+(\d+\/\d+\/\d+)(?:\s+at\s+(\d+:\d+\s*[AP]M))?|On\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)\s+Give\s+KES\s*([\d,]+\.?\d*)\s+cash\s+to\s+(.+?)\s+New M-PESA balance is\s+KES\s*([\d,]+\.?\d*))\.?(?:\s*New M-PESA balance is\s*KES\s*([\d,]+\.?\d*))?/i,
  };

  function parseAmount(str) {
    return parseFloat(str.replace(/,/g, '')) || 0;
  }

  function parseKenyaDate(dateStr, timeStr) {
    // Format: "1/4/26" "9:05 AM"
    const parts = dateStr.split('/');
    if (parts.length !== 3) return new Date();
    const day   = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1;
    const year  = 2000 + parseInt(parts[2]);
    let hour = 0, min = 0;
    if (timeStr) {
      const timeParts = timeStr.trim().split(/[:\s]/);
      hour = parseInt(timeParts[0]);
      min  = parseInt(timeParts[1]);
      const meridiem = timeParts[2] || '';
      if (meridiem.toUpperCase() === 'PM' && hour < 12) hour += 12;
      if (meridiem.toUpperCase() === 'AM' && hour === 12) hour = 0;
    }
    return new Date(year, month, day, hour, min);
  }

  function categorize(type, name, account, customRules = [], amount = 0, raw = '') {
    const n = (name || '').toLowerCase();
    const a = (account || '').toLowerCase();
    const r = (raw || '').toLowerCase();

    // Check custom rules first
    for (const rule of customRules) {
      const keyword = (rule.keyword || '').toLowerCase();
      if (!keyword) continue;
      if (rule.minAmount && amount < rule.minAmount) continue;
      const match = rule.match || 'any';
      const haystack = match === 'name' ? n : match === 'account' ? a : match === 'raw' ? r : `${n} ${a} ${r}`;
      if (haystack.includes(keyword)) {
        return rule.cat;
      }
    }

    if (type === 'receive_money' || type === 'deposit') return 'income';
    if (type === 'fuliza_borrow' || type === 'fuliza_repay') return 'loans_fuliza';
    if (type === 'withdraw') return 'cash_withdrawals';
    if (type === 'airtime') return 'airtime_data';

    // Specific paybill/till name matching
    if (n.includes('kplc') || n.includes('power') || n.includes('water') ||
        n.includes('nairobi water') || n.includes('safaricom home') ||
        a.includes('888880') || a.includes('444400')) return 'bills';
    if (n.includes('dstv') || n.includes('showmax') || n.includes('netflix')) return 'entertainment';
    if (n.includes('safaricom postpaid') || a.includes('100100')) return 'bills';
    if (n.includes('apartment') || n.includes('house') || n.includes('rent') ||
        n.includes('landlord') || n.includes('housing')) return 'rent';
    if (n.includes('school') || n.includes('college') || n.includes('universi') ||
        n.includes('tuition') || n.includes('fees')) return 'school_fees';
    if (n.includes('equity') || n.includes('kcb') || n.includes('ncba') ||
        n.includes('co-op') || n.includes('absa') || n.includes('bank')) return 'bank_transfers';
    if (n.includes('naivas') || n.includes('quickmart') || n.includes('carrefour') ||
        n.includes('shoprite') || n.includes('java') || n.includes('kfc') ||
        n.includes('chicken inn') || n.includes('galitos') || n.includes('restaurant') ||
        n.includes('supermarket') || n.includes('grocery') || n.includes('food')) return 'food_groceries';
    if (n.includes('bolt') || n.includes('uber') || n.includes('shell') ||
        n.includes('vivo') || n.includes('total') || n.includes('petrol') ||
        n.includes('fuel') || n.includes('matatu') || n.includes('boda')) return 'transport';
    if (n.includes('sportpesa') || n.includes('betin') || n.includes('bet') ||
        n.includes('betway') || n.includes('odibets')) return 'betting';

    // Send money to person = family support by default
    if (type === 'send_money') return 'family_support';
    if (type === 'buy_goods') return 'food_groceries';
    if (type === 'paybill') return 'bills';

    return 'unknown';
  }

  function parseSms(smsText, senderDate, customRules = []) {
    if (typeof smsText !== 'string' || !smsText.trim()) return null;
    // Safaricom uses both KES and Ksh, and newer confirmations omit
    // "You have" (for example: "Ksh50.00 sent to ..."). Normalize those
    // harmless wording differences so the structured parsers stay readable.
    const text = smsText.trim()
      .replace(/KSH(?=\s*[\d,.])/gi, 'KES')
      .replace(
        /Confirmed\.\s*KES\s*([\d,]+\.?\d*)\s+sent\s+to\s+/i,
        'Confirmed. You have sent KES $1 to '
      );
    let result = null;

    // Try receive_money
    let m = text.match(PATTERNS.receive_money);
    if (m) {
      result = {
        code: m[1], type: 'receive_money',
        name: m[3].trim(), phone: m[4],
        amount: parseAmount(m[2]), fee: 0,
        balance: parseAmount(m[7]),
        date: parseKenyaDate(m[5], m[6]).toISOString()
      };
    }

    // Try send_money
    if (!result) {
      m = text.match(PATTERNS.send_money);
      if (m) {
        result = {
          code: m[1], type: 'send_money',
          name: m[3].trim(), phone: m[4],
          amount: parseAmount(m[2]),
          fee: parseAmount(m[8] || '0'),
          balance: parseAmount(m[7]),
          date: parseKenyaDate(m[5], m[6]).toISOString()
        };
      }
    }

    // Try paybill (before buy_goods — more specific)
    if (!result) {
      m = text.match(PATTERNS.paybill);
      if (m) {
        result = {
          code: m[1], type: 'paybill',
          name: m[3].trim(), account: m[4],
          amount: parseAmount(m[2]),
          fee: parseAmount(m[8] || '0'),
          balance: parseAmount(m[7]),
          date: parseKenyaDate(m[5], m[6]).toISOString()
        };
      }
    }

    // Try buy_goods
    if (!result) {
      m = text.match(PATTERNS.buy_goods);
      if (m) {
        result = {
          code: m[1], type: 'buy_goods',
          name: m[3].trim(), fee: 0,
          amount: parseAmount(m[2]),
          balance: parseAmount(m[6]),
          date: parseKenyaDate(m[4], m[5]).toISOString()
        };
      }
    }

    // Try withdraw
    if (!result) {
      m = text.match(PATTERNS.withdraw);
      if (m) {
        result = {
          code: m[1], type: 'withdraw',
          name: m[3].trim() + ' Store', agentNumber: m[4],
          amount: parseAmount(m[2]),
          fee: parseAmount(m[8] || '0'),
          balance: parseAmount(m[7]),
          date: parseKenyaDate(m[5], m[6]).toISOString()
        };
      }
    }

    // Try airtime
    if (!result) {
      m = text.match(PATTERNS.airtime);
      if (m) {
        result = {
          code: m[1], type: 'airtime',
          name: 'Safaricom Airtime', fee: 0,
          amount: parseAmount(m[2]),
          balance: parseAmount(m[5]),
          date: parseKenyaDate(m[3], m[4]).toISOString()
        };
      }
    }

    // Try fuliza_borrow
    if (!result) {
      m = text.match(PATTERNS.fuliza_borrow);
      if (m) {
        result = {
          code: 'FULIZA', type: 'fuliza_borrow',
          name: 'Fuliza M-PESA', fee: 0,
          amount: parseAmount(m[2]),
          repayment: parseAmount(m[3]),
          balance: null,
          date: senderDate || new Date().toISOString()
        };
      }
    }

    // Try fuliza_repay
    if (!result) {
      m = text.match(PATTERNS.fuliza_repay);
      if (m) {
        result = {
          code: m[1], type: 'fuliza_repay',
          name: 'Fuliza Repayment', fee: 0,
          amount: parseAmount(m[2]),
          balance: null,
          date: parseKenyaDate(m[3], '').toISOString()
        };
      }
    }

    // Try deposit
    if (!result) {
      m = text.match(PATTERNS.deposit);
      if (m) {
        const isAgentDeposit = Boolean(m[6]);
        const date = isAgentDeposit
          ? parseKenyaDate(m[6], m[7])
          : (m[5]
            ? parseKenyaDate(m[4], m[5])
            : (senderDate ? new Date(senderDate) : parseKenyaDate(m[4], null)));
        result = {
          code: m[1], type: 'deposit',
          name: isAgentDeposit ? m[9].trim() : 'M-PESA Deposit',
          fee: 0,
          amount: parseAmount(isAgentDeposit ? m[8] : (m[2] || m[3])),
          balance: parseAmount(isAgentDeposit ? m[10] : (m[11] || '0')),
          date: date.toISOString()
        };
      }
    }

    // Try reversal
    if (!result) {
      m = text.match(PATTERNS.reversal);
      if (m) {
        result = {
          code: m[1], type: 'reversal',
          name: 'M-Pesa Reversal', fee: 0,
          amount: parseAmount(m[2]),
          balance: 0,
          date: senderDate ? new Date(senderDate).toISOString() : parseKenyaDate(m[3], null).toISOString()
        };
      }
    }

    // GENERIC FALLBACK (If strict regexes fail)
    if (!result) {
      const codeMatch = text.match(/^([A-Z0-9]{8,15})\s/);
      if (codeMatch) {
        const code = codeMatch[1];
        
        const amountRegex = /KES\s*([\d,]+\.?\d*)/gi;
        let amounts = [];
        let amatch;
        while ((amatch = amountRegex.exec(text)) !== null) {
            amounts.push(parseAmount(amatch[1]));
        }
        
        let type = 'unknown';
        const lower = text.toLowerCase();
        if (lower.includes('received')) type = 'receive_money';
        else if (lower.includes('sent')) type = 'send_money';
        else if (lower.includes('paid to')) type = 'buy_goods';
        else if (lower.includes('withdraw')) type = 'withdraw';
        else if (lower.includes('airtime')) type = 'airtime';
        else if (lower.includes('deposited')) type = 'deposit';
        
        const balanceMatch = text.match(/New M-PESA balance is\s*KES\s*([\d,]+\.?\d*)/i);
        const feeMatch = text.match(/Transaction cost,?\s*KES\s*([\d,]+\.?\d*)/i);
        const dateMatch = text.match(/\bon\s+(\d+\/\d+\/\d+)\s+at\s+(\d+:\d+\s*[AP]M)/i);
        const personMatch = text.match(/(?:sent\s+to|received\s+KES\s*[\d,.]+\s+from)\s+(.+?)\s+(\+?\d{9,13})\s+on\b/i);
        const accountMatch = text.match(/sent\s+to\s+(.+?)\s+for account\s+(.+?)\s+on\b/i);
        const merchantMatch = text.match(/paid\s+to\s+(.+?)\.?\s+on\b/i);
        const withdrawalMatch = text.match(/Withdraw\s+KES\s*[\d,.]+\s+from\s+(.+?)\s+New M-PESA balance/i);

        const amount = amounts.length > 0 ? amounts[0] : 0;
        const balance = balanceMatch ? parseAmount(balanceMatch[1]) : 0;
        let name = personMatch?.[1] || accountMatch?.[1] || merchantMatch?.[1] || withdrawalMatch?.[1] || 'M-Pesa transaction';
        let account = accountMatch?.[2];

        if (/safaricom (?:data bundles|airtime)/i.test(name)) type = 'airtime';
        else if (accountMatch) type = 'paybill';
        
        if (type !== 'unknown' && amount > 0) {
            result = {
                code: code, type: type,
                name: name.trim(), account,
                fee: feeMatch ? parseAmount(feeMatch[1]) : 0,
                amount: amount, balance: balance,
                date: dateMatch
                  ? parseKenyaDate(dateMatch[1], dateMatch[2]).toISOString()
                  : (senderDate ? new Date(senderDate).toISOString() : new Date().toISOString()),
                isFallback: true
            };
        }
      }
    }

    if (result) {
      result.category = categorize(result.type, result.name, result.account, customRules, result.amount, smsText);
      result.id = 'TX_' + result.code;
      result.smsDate = senderDate || result.date;
      result.raw = smsText;
      result.userCategory = null; // user override
    }

    return result;
  }

  /**
   * Parse an array of raw SMS objects from Capacitor SMS plugin
   * @param {Array} smsList - [{address, body, date}]
   * @returns {Array} parsed transactions (newest first)
   */
  function parseSmsArray(smsList, customRules = []) {
    return smsList
      .filter(sms => {
        const addr = (sms.address || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        return addr.includes('MPESA');
      })
      .map(sms => {
        const date = new Date(Number(sms.date));
        return parseSms(sms.body, Number.isNaN(date.getTime()) ? undefined : date.toISOString(), customRules);
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  return { parseSms, parseSmsArray, categorize };
})();
