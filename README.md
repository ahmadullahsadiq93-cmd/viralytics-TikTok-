# TikTok Viral Analyzer / Viralytics

React / Express / tRPC / Drizzle creator analytics dashboard with a server-controlled 15-day trial and manual subscription payment review.

## Local commands

- `pnpm install`: install dependencies.
- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve the production server; production start applies pending MySQL migrations first.
- `pnpm db:migrate`: apply checked-in MySQL migrations.
- `pnpm check` / `pnpm test`: typecheck and tests.
- `pnpm env:check`: fail-fast validation of required production variables.

## Google sign-in

The public login flow uses Google OAuth. In Google Cloud Console, create an OAuth client of type **Web application** and add this exact authorized redirect URI:

```text
https://viralytics-tiktok-production.up.railway.app/api/auth/google/callback
```

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as private Railway service variables. `GOOGLE_REDIRECT_URI` is optional for this Railway domain; if set, it must exactly match the URI registered in Google Cloud Console. Never put the client secret in frontend code or commit it to GitHub. Google users are stored under a stable `google:<Google subject>` identity and receive the same server-validated app session as other users. The verified Google account `ahmadullahsadiq93@gmail.com` is the only administrator; no extra variable is needed. Set the private Railway `OWNER_EMAIL` variable only if that address changes.

## Manual payment system

The payment flow is intentionally manual. Users can select an administrator-enabled crypto, PayPal, or Visa method, read the current instructions, enter the amount and transaction reference, optionally upload a receipt, and submit a pending request. Admins can configure methods, wallets, PayPal email, Visa payment URL, plan prices, plan durations, and approve or reject requests from the protected Admin page.

Receipt files are uploaded through the existing private storage helper. Only the private object key is persisted in MySQL; the Admin API issues a short-lived signed URL after authorization. The application never asks for or stores full card numbers or CVV.

Before deploying this version:

1. Run `pnpm db:migrate` against the configured MySQL database. All checked-in migrations are registered in `drizzle/meta/_journal.json`; the column additions are also safe when a deployment database already contains those columns.
2. Configure `DATABASE_URL` (or link Railway's MySQL service so its `MYSQL_URL` variable is available), `MANUS_JWT_SECRET`, `MANUS_PROJECT_ID`, and `MANUS_OAUTH_API_URL`. The OAuth URL is required for sign-in and user synchronization; no OAuth credentials or API keys are invented by this project.
3. Optionally set `OWNER_EMAIL` to a different verified Google owner address. Without it, the built-in `ahmadullahsadiq93@gmail.com` remains the only administrator.
4. Configure `MANUS_API_URL` and `MANUS_API_KEY` for the private receipt storage helper, or provide the private object-storage adapter used by the deployment platform.
5. For live TikTok connection, configure all three values: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, and `TIKTOK_REDIRECT_URI`. For this Railway deployment, set `TIKTOK_REDIRECT_URI` to `https://viralytics-tiktok-production.up.railway.app/api/tiktok/oauth/callback` and register that exact HTTPS callback in the TikTok Developer Portal. The TikTok app must be approved for Login Kit and Display API with `user.info.basic` and `video.list` scopes. Tokens are exchanged and refreshed only on the server and are encrypted before MySQL storage.
6. Deploy behind HTTPS. Railway uses the same `pnpm@12.26.0` declared in `package.json`, installs with the frozen lockfile, builds the Vite client and bundled server, applies pending migrations, and starts `dist/index.js`.

Payment approval changes the user to the selected plan and extends `subscriptionEndsAt` by the administrator-configured duration. Payment status and subscription activation are committed in one database transaction with row locks, so a failed activation rolls back the approval and concurrent admin clicks cannot extend a subscription twice. Analytics are locked when the free trial or approved paid subscription expires.

The live `analytics.profile` and `analytics.videos` server procedures call TikTok Display API and use `analyticsProcedure`, so expired users are rejected before token retrieval or an upstream TikTok request. The existing dashboard now displays the authorized profile and video list when available, while charts, insight cards, and engagement metrics that are not returned by the approved Display API remain explicitly labeled illustrative or unavailable data.

The old `approveProRequest` compatibility mutation is intentionally disabled. It cannot activate a plan from a user ID alone; every activation must come from an approved manual payment request and the configured plan duration.

Prices and payment details are stored in MySQL and are not hardcoded in the payment UI. Real TikTok profile/video retrieval still requires an approved Developer application, configured credentials, an actual OAuth connection, and production testing; no live OAuth/API success is claimed by this package. Any unsupported follower, following, likes, or engagement values remain labeled as unavailable or preview data.

## Owner-only administrator setup

The only administrator is the verified Google account `ahmadullahsadiq93@gmail.com`. The server accepts that address only when the session's `loginMethod` is `google`; the Google callback stores an email only after Google reports `email_verified: true`. A database role or a browser-supplied value never grants admin access. Set the optional server-only `OWNER_EMAIL` variable to override the default address without editing source code.

Both the `/admin` document route and every admin API are gated on the server. An anonymous request is redirected to `/login`, and a signed-in non-owner is redirected to `/` without receiving the admin page shell.

To verify the setup:

1. Sign in to the deployed Viralytics site with `ahmadullahsadiq93@gmail.com`.
2. Open the sidebar. The **Admin Panel** item appears only for that account.
3. Open **Admin Panel**. The page shows live registered-user, TikTok connection and pending payment totals.
4. Sign in with another Google account. The **Admin Panel** item is absent, `/admin` redirects to the dashboard, and admin API calls return `FORBIDDEN`.

Never put `OWNER_EMAIL` in `client/.env`, Vite variables, frontend code, screenshots, or public documentation. Full card numbers and CVV are never collected or stored; Visa uses an administrator-managed secure payment link.
