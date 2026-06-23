const FROM_EMAIL = 'M-Pesa Tracker <mpesatracker@mycalculators.co.ke>';

interface Env {
  DB: D1Database;
  RESEND_API_KEY: string;
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extra },
  });

const bytesToBase64 = (bytes: Uint8Array) => {
  let value = '';
  bytes.forEach(byte => { value += String.fromCharCode(byte); });
  return btoa(value);
};

const randomToken = (size = 32) => {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToBase64(new Uint8Array(digest));
};

const hashPin = async (pin: string, salt: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 },
    key,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
};

const secureEqual = (left: string, right: string) => {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
};

async function ensureSchema(db: D1Database) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, pin_hash TEXT NOT NULL, pin_salt TEXT, email_verified_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)'),
    db.prepare('CREATE TABLE IF NOT EXISTS email_verifications (user_id INTEGER PRIMARY KEY, code_hash TEXT NOT NULL, expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)'),
    db.prepare('CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, token_hash TEXT UNIQUE NOT NULL, expires_at TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)'),
    db.prepare('CREATE TABLE IF NOT EXISTS login_attempts (email TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, window_started TEXT NOT NULL)'),
  ]);

  // Upgrade databases created by the original Worker.
  for (const statement of [
    'ALTER TABLE users ADD COLUMN pin_salt TEXT',
    'ALTER TABLE users ADD COLUMN email_verified_at TEXT',
  ]) {
    try { await db.exec(statement); } catch (_) { /* Column already exists. */ }
  }
}

async function sendEmail(env: Env, to: string, subject: string, fullHtml: string) {
  if (!env.RESEND_API_KEY) throw new Error('Email service is not configured');
  
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: [to],
      subject: subject,
      html: fullHtml,
    }),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
}

async function sendVerificationEmail(env: Env, email: string, code: string) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Confirm your M-Pesa Tracker account</title>
</head>
<body style="margin:0; padding:0; background:#f4f7f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#102018;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f5; padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px; background:#ffffff; border:1px solid #e6eee9; border-radius:18px; overflow:hidden; box-shadow:0 10px 30px rgba(16,32,24,0.06);">
          <tr>
            <td style="padding:26px 28px 20px 28px; border-bottom:1px solid #eef3f0;">
              <table role="presentation" cellspacing="0" cellpadding="0" width="100%">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="width:42px; height:42px; border-radius:12px; background:#16a34a; color:#ffffff; font-size:22px; font-weight:800; text-align:center; line-height:42px;">M</td>
                        <td style="padding-left:12px;">
                          <div style="font-size:18px; font-weight:800; letter-spacing:-0.3px; color:#102018;">M-Pesa Tracker</div>
                          <div style="font-size:13px; color:#728278; margin-top:2px;">Built for everyday money clarity</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:34px 28px 10px 28px;">
              <h1 style="margin:0 0 12px 0; font-size:26px; line-height:1.2; letter-spacing:-0.7px; color:#102018;">Confirm your account</h1>
              <p style="margin:0; font-size:16px; line-height:1.6; color:#405047;">Hi, use this code to finish signing in to M-Pesa Tracker.</p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px 8px 28px;">
              <div style="border:1px solid #bfe8ce; background:#f7fcf9; border-radius:16px; padding:22px 18px; text-align:center;">
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1.2px; color:#16a34a; margin-bottom:10px;">Verification code</div>
                <div style="font-size:36px; line-height:1; font-weight:850; letter-spacing:9px; color:#102018;">${code}</div>
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:12px 28px 30px 28px;">
              <p style="margin:0 0 14px 0; font-size:14px; line-height:1.6; color:#6f7d74;">This code expires in <strong style="color:#102018;">10 minutes</strong>. If you did not request it, you can safely ignore this email.</p>
              <table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin-top:22px;">
                <tr>
                  <td style="font-size:13px; color:#607066; padding:10px 0; border-top:1px solid #eef3f0;">🔒 Private</td>
                  <td style="font-size:13px; color:#607066; padding:10px 0; border-top:1px solid #eef3f0; text-align:center;">🇰🇪 Built for Kenya</td>
                  <td style="font-size:13px; color:#607066; padding:10px 0; border-top:1px solid #eef3f0; text-align:right;">No bank connection</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background:#fbfcfb; padding:22px 28px; border-top:1px solid #eef3f0; text-align:center;">
              <p style="margin:0; font-size:13px; color:#66756c;">&copy; ${new Date().getFullYear()} M-Pesa Tracker</p>
              <p style="margin:7px 0 0 0; font-size:12px; color:#98a39d;">Independent app. Not affiliated with Safaricom PLC.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  await sendEmail(env, email, 'Confirm your M-Pesa Tracker account', html);
}

async function createSession(db: D1Database, userId: number) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .bind(userId, tokenHash, expiresAt)
    .run();
  return { token, expiresAt };
}

async function authenticate(request: Request, db: D1Database) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const tokenHash = await sha256(header.slice(7));
  return db.prepare(`
    SELECT users.id, users.name, users.email, sessions.id AS session_id
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > CURRENT_TIMESTAMP
  `).bind(tokenHash).first<{ id: number; name: string; email: string; session_id: number }>();
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    try {
      await ensureSchema(env.DB);
      await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP').run();
      const path = new URL(request.url).pathname;

      if (path === '/register' && request.method === 'POST') {
        const { name, email, pin } = await request.json() as { name?: string; email?: string; pin?: string };
        const cleanName = name?.trim();
        const cleanEmail = email?.trim().toLowerCase();
        if (!cleanName || !cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail) || !/^\d{4}$/.test(pin || '')) {
          return json({ error: 'Valid name, email, and 4-digit PIN required' }, 400, corsHeaders);
        }

        const existing = await env.DB.prepare('SELECT id, email_verified_at FROM users WHERE email = ?')
          .bind(cleanEmail).first<{ id: number; email_verified_at: string | null }>();
        if (existing?.email_verified_at) return json({ error: 'An account with this email already exists' }, 409, corsHeaders);

        const salt = randomToken(16);
        const pinHash = await hashPin(pin!, salt);
        let userId = existing?.id;
        if (userId) {
          await env.DB.prepare('UPDATE users SET name = ?, pin_hash = ?, pin_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .bind(cleanName, pinHash, salt, userId).run();
        } else {
          const result = await env.DB.prepare('INSERT INTO users (name, email, pin_hash, pin_salt) VALUES (?, ?, ?, ?)')
            .bind(cleanName, cleanEmail, pinHash, salt).run();
          userId = Number(result.meta.last_row_id);
        }

        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        await env.DB.prepare(`
          INSERT INTO email_verifications (user_id, code_hash, expires_at, attempts)
          VALUES (?, ?, ?, 0)
          ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
        `).bind(userId, await sha256(code), expiresAt).run();
        await sendVerificationEmail(env, cleanEmail, code);
        return json({ success: true, email: cleanEmail }, 201, corsHeaders);
      }

      if (path === '/verify-email' && request.method === 'POST') {
        const { email, code } = await request.json() as { email?: string; code?: string };
        const cleanEmail = email?.trim().toLowerCase();
        const record = await env.DB.prepare(`
          SELECT users.id, email_verifications.code_hash, email_verifications.expires_at, email_verifications.attempts
          FROM users JOIN email_verifications ON email_verifications.user_id = users.id
          WHERE users.email = ?
        `).bind(cleanEmail).first<{ id: number; code_hash: string; expires_at: string; attempts: number }>();
        if (!record || record.attempts >= 5 || new Date(record.expires_at) <= new Date()) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        await env.DB.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = ?').bind(record.id).run();
        if (!secureEqual(record.code_hash, await sha256(code || ''))) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        await env.DB.batch([
          env.DB.prepare('UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE id = ?').bind(record.id),
          env.DB.prepare('DELETE FROM email_verifications WHERE user_id = ?').bind(record.id),
        ]);
        const session = await createSession(env.DB, record.id);
        
        // Send Welcome Email
        const welcomeHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to M-Pesa Tracker</title>
</head>
<body style="margin:0; padding:0; background:#f4f7f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#102018;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f5; padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px; background:#ffffff; border:1px solid #e6eee9; border-radius:18px; overflow:hidden; box-shadow:0 10px 30px rgba(16,32,24,0.06);">
          <tr>
            <td style="padding:26px 28px 20px 28px; border-bottom:1px solid #eef3f0;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:42px; height:42px; border-radius:12px; background:#16a34a; color:#ffffff; font-size:22px; font-weight:800; text-align:center; line-height:42px;">M</td>
                  <td style="padding-left:12px;">
                    <div style="font-size:18px; font-weight:800; letter-spacing:-0.3px; color:#102018;">M-Pesa Tracker</div>
                    <div style="font-size:13px; color:#728278; margin-top:2px;">Your money, clearly organized</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:34px 28px 14px 28px;">
              <h1 style="margin:0 0 12px 0; font-size:28px; line-height:1.18; letter-spacing:-0.8px; color:#102018;">You're in.</h1>
              <p style="margin:0; font-size:16px; line-height:1.6; color:#405047;">Your M-Pesa Tracker account is ready. You can now start turning your transactions into simple spending insights.</p>
            </td>
          </tr>

          <tr>
            <td style="padding:12px 28px 8px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7fcf9; border:1px solid #dcefe4; border-radius:16px; padding:8px 0;">
                <tr>
                  <td style="padding:12px 18px; font-size:15px; color:#24332a;">✓ Track M-Pesa spending automatically</td>
                </tr>
                <tr>
                  <td style="padding:12px 18px; font-size:15px; color:#24332a; border-top:1px solid #e7f3ec;">✓ See daily, weekly, and monthly summaries</td>
                </tr>
                <tr>
                  <td style="padding:12px 18px; font-size:15px; color:#24332a; border-top:1px solid #e7f3ec;">✓ Understand fees, budgets, and spending patterns</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 28px 34px 28px;">
              <p style="margin:0; font-size:14px; line-height:1.6; color:#6f7d74;">Your transaction data is stored locally on your device. M-Pesa Tracker does not need your M-Pesa PIN or bank login.</p>
            </td>
          </tr>

          <tr>
            <td style="background:#fbfcfb; padding:22px 28px; border-top:1px solid #eef3f0; text-align:center;">
              <p style="margin:0; font-size:13px; color:#66756c;">&copy; ${new Date().getFullYear()} M-Pesa Tracker</p>
              <p style="margin:7px 0 0 0; font-size:12px; color:#98a39d;">Independent app. Not affiliated with Safaricom PLC.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
        ctx.waitUntil(sendEmail(env, cleanEmail!, "Welcome to M-Pesa Tracker", welcomeHtml).catch(console.error));

        return json({ success: true, ...session }, 200, corsHeaders);
      }

      if (path === '/login' && request.method === 'POST') {
        const { email, pin } = await request.json() as { email?: string; pin?: string };
        const cleanEmail = email?.trim().toLowerCase() || '';
        const attempt = await env.DB.prepare('SELECT attempts, window_started FROM login_attempts WHERE email = ?')
          .bind(cleanEmail).first<{ attempts: number; window_started: string }>();
        const windowActive = attempt && Date.now() - new Date(attempt.window_started).getTime() < 15 * 60 * 1000;
        if (windowActive && attempt.attempts >= 5) {
          return json({ error: 'Too many login attempts. Try again in 15 minutes.' }, 429, corsHeaders);
        }
        const user = await env.DB.prepare('SELECT id, name, email, pin_hash, pin_salt, email_verified_at FROM users WHERE email = ?')
          .bind(cleanEmail).first<{ id: number; name: string; email: string; pin_hash: string; pin_salt: string | null; email_verified_at: string | null }>();
        if (!user?.pin_salt || !secureEqual(user.pin_hash, await hashPin(pin || '', user.pin_salt))) {
          await env.DB.prepare(`
            INSERT INTO login_attempts (email, attempts, window_started) VALUES (?, 1, ?)
            ON CONFLICT(email) DO UPDATE SET
              attempts = CASE WHEN window_started < ? THEN 1 ELSE attempts + 1 END,
              window_started = CASE WHEN window_started < ? THEN excluded.window_started ELSE window_started END
          `).bind(cleanEmail, new Date().toISOString(), new Date(Date.now() - 15 * 60 * 1000).toISOString(), new Date(Date.now() - 15 * 60 * 1000).toISOString()).run();
          return json({ error: 'Invalid email or PIN' }, 401, corsHeaders);
        }
        if (!user.email_verified_at) return json({ error: 'Verify your email before logging in' }, 403, corsHeaders);
        await env.DB.prepare('DELETE FROM login_attempts WHERE email = ?').bind(cleanEmail).run();
        const session = await createSession(env.DB, user.id);
        
        // Send Login Alert Email
        const dateString = new Date().toLocaleString('en-KE', { 
          timeZone: 'Africa/Nairobi', 
          weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' 
        });
        const timeString = new Date().toLocaleString('en-KE', { 
          timeZone: 'Africa/Nairobi', 
          hour: 'numeric', minute: '2-digit', hour12: true 
        });
        const device = request.headers.get('User-Agent')?.includes('Android') ? 'Android' : request.headers.get('User-Agent')?.includes('iPhone') ? 'iOS' : 'Web Browser';
        const location = request.cf?.country || 'Kenya';
        
        const alertHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New login to your M-Pesa Tracker account</title>
</head>
<body style="margin:0; padding:0; background:#f4f7f5; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif; color:#102018;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f5; padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px; background:#ffffff; border:1px solid #e6eee9; border-radius:18px; overflow:hidden; box-shadow:0 10px 30px rgba(16,32,24,0.06);">
          <tr>
            <td style="padding:26px 28px 20px 28px; border-bottom:1px solid #eef3f0;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:42px; height:42px; border-radius:12px; background:#16a34a; color:#ffffff; font-size:22px; font-weight:800; text-align:center; line-height:42px;">M</td>
                  <td style="padding-left:12px;">
                    <div style="font-size:18px; font-weight:800; letter-spacing:-0.3px; color:#102018;">M-Pesa Tracker</div>
                    <div style="font-size:13px; color:#728278; margin-top:2px;">Account security alert</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:34px 28px 12px 28px;">
              <h1 style="margin:0 0 12px 0; font-size:26px; line-height:1.2; letter-spacing:-0.7px; color:#102018;">New login detected</h1>
              <p style="margin:0; font-size:16px; line-height:1.6; color:#405047;">Hi ${user.name.split(' ')[0]}, we noticed a new login to your M-Pesa Tracker account.</p>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 28px 12px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fffaf0; border:1px solid #fde4b4; border-radius:16px;">
                <tr>
                  <td style="padding:18px;">
                    <div style="font-size:12px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#b45309; margin-bottom:8px;">Login details</div>
                    <div style="font-size:16px; color:#102018; font-weight:750; line-height:1.5;">${dateString}<br />${timeString}</div>
                    <div style="font-size:14px; color:#6f5f42; margin-top:10px; line-height:1.5;">Device: ${device}<br />Location: ${location}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:14px 28px 34px 28px;">
              <p style="margin:0 0 14px 0; font-size:15px; line-height:1.6; color:#405047;"><strong style="color:#102018;">Was this you?</strong> No action is required.</p>
              <p style="margin:0 0 22px 0; font-size:15px; line-height:1.6; color:#405047;">If you did not log in, log in and reset your PIN immediately to review your account security.</p>
            </td>
          </tr>

          <tr>
            <td style="background:#fbfcfb; padding:22px 28px; border-top:1px solid #eef3f0; text-align:center;">
              <p style="margin:0; font-size:13px; color:#66756c;">&copy; ${new Date().getFullYear()} M-Pesa Tracker</p>
              <p style="margin:7px 0 0 0; font-size:12px; color:#98a39d;">Independent app. Not affiliated with Safaricom PLC.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
        ctx.waitUntil(sendEmail(env, user.email, "New login detected on your account", alertHtml).catch(console.error));

        return json({ success: true, user: { id: user.id, name: user.name, email: user.email }, ...session }, 200, corsHeaders);
      }

      if (path === '/request-pin-reset' && request.method === 'POST') {
        const { email } = await request.json() as { email?: string };
        const cleanEmail = email?.trim().toLowerCase() || '';
        const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ? AND email_verified_at IS NOT NULL')
          .bind(cleanEmail).first<{ id: number; email: string }>();
        if (user) {
          const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
          const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
          await env.DB.prepare(`
            INSERT INTO email_verifications (user_id, code_hash, expires_at, attempts)
            VALUES (?, ?, ?, 0)
            ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
          `).bind(user.id, await sha256(code), expiresAt).run();
          await sendVerificationEmail(env, user.email, code);
        }
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/complete-pin-reset' && request.method === 'POST') {
        const { email, code, newPin } = await request.json() as { email?: string; code?: string; newPin?: string };
        const cleanEmail = email?.trim().toLowerCase() || '';
        if (!/^\d{6}$/.test(code || '') || !/^\d{4}$/.test(newPin || '')) {
          return json({ error: 'Valid code and 4-digit PIN required' }, 400, corsHeaders);
        }
        const record = await env.DB.prepare(`
          SELECT users.id, users.name, users.email, email_verifications.code_hash, email_verifications.expires_at, email_verifications.attempts
          FROM users JOIN email_verifications ON email_verifications.user_id = users.id
          WHERE users.email = ? AND users.email_verified_at IS NOT NULL
        `).bind(cleanEmail).first<{ id: number; name: string; email: string; code_hash: string; expires_at: string; attempts: number }>();
        if (!record || record.attempts >= 5 || new Date(record.expires_at) <= new Date()) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        await env.DB.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = ?').bind(record.id).run();
        if (!secureEqual(record.code_hash, await sha256(code || ''))) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        const salt = randomToken(16);
        const pinHash = await hashPin(newPin!, salt);
        await env.DB.batch([
          env.DB.prepare('UPDATE users SET pin_hash = ?, pin_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(pinHash, salt, record.id),
          env.DB.prepare('DELETE FROM email_verifications WHERE user_id = ?').bind(record.id),
        ]);
        const session = await createSession(env.DB, record.id);
        return json({ success: true, user: { id: record.id, name: record.name, email: record.email }, ...session }, 200, corsHeaders);
      }

      if (path === '/verify-pin' && request.method === 'POST') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const { pin } = await request.json() as { pin?: string };
        const dbUser = await env.DB.prepare('SELECT pin_hash, pin_salt FROM users WHERE id = ?').bind(user.id).first<{ pin_hash: string; pin_salt: string | null }>();
        if (!dbUser?.pin_salt || !secureEqual(dbUser.pin_hash, await hashPin(pin || '', dbUser.pin_salt))) {
          return json({ error: 'Invalid PIN' }, 401, corsHeaders);
        }
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/me' && request.method === 'GET') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        return json({ user: { id: user.id, name: user.name, email: user.email } }, 200, corsHeaders);
      }

      if (path === '/logout' && request.method === 'POST') {
        const user = await authenticate(request, env.DB);
        if (user) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(user.session_id).run();
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/request-pin-change' && request.method === 'POST') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        await env.DB.prepare(`
          INSERT INTO email_verifications (user_id, code_hash, expires_at, attempts)
          VALUES (?, ?, ?, 0)
          ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
        `).bind(user.id, await sha256(code), expiresAt).run();
        await sendVerificationEmail(env, user.email, code);
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/change-pin' && request.method === 'POST') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const { code, newPin } = await request.json() as { code?: string; newPin?: string };
        if (!code || !/^\d{4}$/.test(newPin || '')) return json({ error: 'Valid 4-digit PIN and code required' }, 400, corsHeaders);
        
        const record = await env.DB.prepare(`
          SELECT code_hash, expires_at, attempts FROM email_verifications WHERE user_id = ?
        `).bind(user.id).first<{ code_hash: string; expires_at: string; attempts: number }>();
        
        if (!record || record.attempts >= 5 || new Date(record.expires_at) <= new Date()) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        await env.DB.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = ?').bind(user.id).run();
        if (!secureEqual(record.code_hash, await sha256(code))) {
          return json({ error: 'Verification code is invalid or expired' }, 400, corsHeaders);
        }
        
        const salt = randomToken(16);
        const pinHash = await hashPin(newPin, salt);
        await env.DB.batch([
          env.DB.prepare('UPDATE users SET pin_hash = ?, pin_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(pinHash, salt, user.id),
          env.DB.prepare('DELETE FROM email_verifications WHERE user_id = ?').bind(user.id),
        ]);
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/sessions' && request.method === 'GET') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const sessions = await env.DB.prepare('SELECT id, created_at, expires_at FROM sessions WHERE user_id = ? ORDER BY created_at DESC')
          .bind(user.id).all();
        return json({ sessions: sessions.results.map(s => ({ ...s, is_current: s.id === user.session_id })) }, 200, corsHeaders);
      }

      if (path === '/sessions' && request.method === 'DELETE') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(user.id, user.session_id).run();
        return json({ success: true }, 200, corsHeaders);
      }

      if (path.startsWith('/sessions/') && request.method === 'DELETE') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const sessionId = parseInt(path.split('/')[2], 10);
        if (isNaN(sessionId)) return json({ error: 'Invalid session ID' }, 400, corsHeaders);
        await env.DB.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').bind(sessionId, user.id).run();
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/account' && request.method === 'DELETE') {
        const user = await authenticate(request, env.DB);
        if (!user) return json({ error: 'Unauthorized' }, 401, corsHeaders);
        const { pin } = await request.json() as { pin?: string };
        const dbUser = await env.DB.prepare('SELECT pin_hash, pin_salt FROM users WHERE id = ?').bind(user.id).first<{ pin_hash: string; pin_salt: string | null }>();
        if (!dbUser?.pin_salt || !secureEqual(dbUser.pin_hash, await hashPin(pin || '', dbUser.pin_salt))) {
          return json({ error: 'Invalid PIN' }, 403, corsHeaders);
        }
        await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
        return json({ success: true }, 200, corsHeaders);
      }

      if (path === '/health' && request.method === 'GET') return json({ status: 'ok', service: 'M-Pesa Tracker API' }, 200, corsHeaders);
      return json({ error: 'Endpoint not found' }, 404, corsHeaders);
    } catch (error) {
      console.error('API error:', error);
      const message = error instanceof Error && error.message === 'Email service is not configured'
        ? error.message
        : 'Request failed';
      return json({ error: message }, message.includes('configured') ? 503 : 500, corsHeaders);
    }
  },
};
