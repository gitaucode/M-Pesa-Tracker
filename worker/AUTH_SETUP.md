# Authentication setup

The Worker stores users, verification codes, login throttles, and hashed sessions in D1. The app stores only the opaque session token required to authenticate API requests.

## Email delivery

1. Verify a sending domain in Resend.
2. Add the API key and sender to the Worker:

```powershell
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put FROM_EMAIL
```

Use a sender such as `M-Pesa Tracker <auth@yourdomain.com>` for `FROM_EMAIL`.

For local Worker development, copy `.dev.vars.example` to `.dev.vars` and replace its placeholder values. Never commit `.dev.vars`.

## Deploy

```powershell
npm install
npx wrangler deploy --env=""
```

Existing accounts created by the old reversible-PIN implementation must register again once. New accounts receive a six-digit email code that expires after 10 minutes; successful verification creates a revocable 30-day session.
