# TikTok Viral Analyzer / Viralytics

React / Express / tRPC / Drizzle creator analytics dashboard with a server-controlled 15-day trial and manual subscription payment review.

## Local commands

- `pnpm install`: install dependencies.
- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve the production server.
- `pnpm db:migrate`: apply checked-in MySQL migrations.
- `pnpm check` / `pnpm test`: typecheck and tests.
- `pnpm env:check`: fail-fast validation of required production variables.

## Google sign-in

The public login flow uses Google OAuth. In Google Cloud Console, create an OAuth client of type **Web application** and add this exact authorized redirect URI:

```text
https://viralytics-tiktok-production.up.railway.app/api/auth/google/callback
```

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as private Railway service variables. `GOOGLE_REDIRECT_URI` is optional for this Railway domain; if set, it must exactly match the URI registered in Google Cloud Console. Never put the client secret in frontend code or commit it to GitHub. Google users are stored under a stable `google:<Google subject>` identity and receive the same server-validated app session as other users. The verified Google account `ahmadullahsadiq93@gmail.com` is the default owner; no extra variable is needed. A different owner can be configured with the private Railway `OWNER_OPEN_ID` or `OWNER_EMAIL` variable.

## Manual payment system

The payment flow is intentionally manual. Users can select an administrator-enabled crypto, PayPal, or Visa method, read the current instructions, enter the amount and transaction reference, optionally upload a receipt, and submit a pending request. Admins can configure methods, wallets, PayPal email, Visa payment URL, plan prices, plan durations, and approve or reject requests from the protected Admin page.

Receipt files are uploaded through the existing private storage helper. Only the private object key is persisted in MySQL; the Admin API issues a short-lived signed URL after authorization. The application never asks for or stores full card numbers or CVV.

Before deploying this version:

1. Run `pnpm db:migrate` against the configured MySQL database. All checked-in migrations are registered in `drizzle/meta/_journal.json`; the column additions are also safe when a deployment database already contains those columns.
2. Configure `DATABASE_URL`, `MANUS_JWT_SECRET`, `MANUS_PROJECT_ID`, and `MANUS_OAUTH_API_URL`. The OAuth URL is required for sign-in and user synchronization; no OAuth credentials or API keys are invented by this project.
3. Optionally configure `OWNER_OPEN_ID` (an authenticated owner OpenID) or `OWNER_EMAIL` (a different verified Google owner address). Without either, the built-in verified Google owner `ahmadullahsadiq93@gmail.com` remains the only administrator.
4. Configure `MANUS_API_URL` and `MANUS_API_KEY` for the private receipt storage helper, or provide the private object-storage adapter used by the deployment platform.
5. For live TikTok connection, configure all three values: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, and `TIKTOK_REDIRECT_URI`. For this Railway deployment, set `TIKTOK_REDIRECT_URI` to `https://viralytics-tiktok-production.up.railway.app/api/tiktok/oauth/callback` and register that exact HTTPS callback in the TikTok Developer Portal. The TikTok app must be approved for Login Kit and Display API with `user.info.basic` and `video.list` scopes. Tokens are exchanged and refreshed only on the server and are encrypted before MySQL storage.
6. Deploy behind HTTPS. Railway uses the same `pnpm@12.26.0` declared in `package.json`, installs with the frozen lockfile, builds the Vite client and bundled server, and starts `dist/index.js`.

Payment approval changes the user to the selected plan and extends `subscriptionEndsAt` by the administrator-configured duration. Payment status and subscription activation are committed in one database transaction with row locks, so a failed activation rolls back the approval and concurrent admin clicks cannot extend a subscription twice. Analytics are locked when the free trial or approved paid subscription expires.

The live `analytics.profile` and `analytics.videos` server procedures call TikTok Display API and use `analyticsProcedure`, so expired users are rejected before token retrieval or an upstream TikTok request. The existing dashboard now displays the authorized profile and video list when available, while charts, insight cards, and engagement metrics that are not returned by the approved Display API remain explicitly labeled illustrative or unavailable data.

The old `approveProRequest` compatibility mutation is intentionally disabled. It cannot activate a plan from a user ID alone; every activation must come from an approved manual payment request and the configured plan duration.

Prices and payment details are stored in MySQL and are not hardcoded in the payment UI. Real TikTok profile/video retrieval still requires an approved Developer application, configured credentials, an actual OAuth connection, and production testing; no live OAuth/API success is claimed by this package. Any unsupported follower, following, likes, or engagement values remain labeled as unavailable or preview data.

## Owner-only administrator setup

The default owner is the verified Google account `ahmadullahsadiq93@gmail.com`. The server accepts that address only when the session's `loginMethod` is `google`; the Google callback stores an email only after Google reports `email_verified: true`. Set the optional server-only `OWNER_EMAIL` variable to override the default address without editing source code.

The existing `OWNER_OPEN_ID` path remains supported for a server-configured owner identity. An empty or missing `OWNER_OPEN_ID` disables only that path; the verified Google owner email still grants access. A database role by itself is not sufficient to call an admin API.

Both the `/admin` document route and every admin API are gated on the server. An anonymous request is redirected to `/login`, and a signed-in non-owner is redirected to `/` without receiving the admin page shell.

To configure the owner in Railway:

1. Sign in to the deployed Viralytics site with the account that must own administration.
2. Open **Settings** and copy the value shown under **Owner setup identity → Your authenticated OpenID**. This panel shows only the currently authenticated user's own ID; it does not reveal the configured owner ID.
3. In Railway, open the Viralytics project, select the deployed service, open the **Variables** tab, and click **New Variable**.
4. Enter `OWNER_OPEN_ID` as the variable name and paste the copied stable OpenID as its value. Do not add quotes or whitespace.
5. Save the variable and use Railway's **Redeploy** (or deploy the new version) so the server loads it.
6. Sign out and sign in again. The owner account will see the **Admin Panel** menu; other accounts will not, and their direct `/admin` requests and admin API calls remain forbidden.

Never put `OWNER_OPEN_ID` in `client/.env`, Vite variables, frontend code, screenshots, or public documentation. If the wrong account was configured, replace the Railway variable with the correct authenticated OpenID and redeploy. Full card numbers and CVV are never collected or stored; Visa uses an administrator-managed secure payment link.
