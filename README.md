# AskVest Web

Mobile-first web app for AskVest. Think smarter. Invest confidently.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router) + TypeScript | Server route handlers act as a backend-for-frontend for the .NET API |
| Styling | Tailwind CSS 4 | Figma tokens live in `src/app/globals.css` |
| Forms | React Hook Form + Zod | Same schema validates on the client and in the API route |
| Data | TanStack Query | Loading, error and retry states for API calls |
| API types | openapi-typescript (planned) | Generate types from the backend's OpenAPI spec once it's on Render |

### How it talks to the backend

```
Browser  ->  Next.js /api/* route handlers  ->  AskVest .NET API (Render)
```

The browser never calls the .NET API directly. Tokens will be kept in `httpOnly`
cookies set by the route handlers, so browser JavaScript never sees them, and
there is no CORS setup needed between Vercel and Render.

Until `BACKEND_API_URL` is set, the route handlers use mocks in `src/lib/api/mocks.ts`.

## Getting started

```bash
npm install
cp .env.example .env.local   # leave BACKEND_API_URL empty to use mocks
npm run dev                  # http://localhost:3000
```

Open it at phone width (390px) in dev tools, or on your phone over the local network.

Mock test values (used while `BACKEND_API_URL` is empty):
- Sign up: any details. `down@askvest.test` shows "couldn't reach AskVest"
- Verify email: `123456` is correct, anything else is incorrect
- Log in: password `Askvest2026x`. `unverified@askvest.test` goes to verify email, `newdevice@askvest.test` goes to the device code screen (code `123456`)
- Forgot password: any email, then reset code `123456`
- Personalisation: needs a logged-in session (log in first), then any answers
- Home: "I agree" to the terms, then "Start practising" shows a sample practice portfolio. Real money stays blocked on identity verification. Resets when the dev server restarts

Point at the real API by setting `BACKEND_API_URL` (e.g. the Render URL) in `.env.local`. The API docs are at `<BACKEND_API_URL>/scalar`.

## Screens

| Figma frame | Route | Status |
|---|---|---|
| 01 Splash | `/` | Done |
| 02 Welcome + Onboarding 2, 3 | `/welcome` | Done (swipeable carousel) |
| 03 / 03b Sign up | `/sign-up` | Done (mock API). Google/Apple show "coming soon" |
| 04 to 04d Email verification | `/verify-email` | Done (mock API) |
| 05 to 05c Login | `/login` | Done (mock API, biometrics hidden) |
| 06 Forgot password, Enter code, Set new password | `/forgot-password`, `/reset-password` | Done (code based, matches backend) |
| 07 to 10b Personalisation | `/personalise` | Done (saves to `/account/onboarding` + `/compliance/country`, needs login) |
| 01 Main Home (Real money / Practice mode) | `/home` | Done, see notes below |
| Portfolio | `/portfolio` | Done |
| Recent Activity, View All | `/activity` | Done (orders for the chosen mode) |
| Explore | `/explore` | Done (catalog search, filters, watchlist) |
| Notifications | `/notifications` | Done (`/notifications`) |
| Watchlist, View All | `/watchlist` | Done (Edit to remove) |
| Send a gift, review, Gift sent, receipt | `/gift` | Done (`/real/gifts`) |
| Deposit (crypto, currency) | `/funding/deposit` | Done |
| Withdraw, review, PIN, progress, success, failed | `/funding/withdraw` | Done |
| Credit, Add bank account | `/funding/*` | Placeholders until designed |
| New real-money account (Finish setting up) | `/home` (Real money) | Done |
| You're ready (training completed) | end of `/personalise` | Done |
| Ask AI | `/ask` | UI done, sample conversation |
| Profile | `/profile` | Done. Menu sub-pages are placeholders |
| Nav bar | all app tabs | Done |

## Backend contract (askvest12/AskVest)

Route handlers in `src/app/api/auth/*` call `/api/v1/auth/*` and unwrap the `{ success, message, data, error }` envelope.
- `Idempotency-Key` is sent on sign-up, verify-email, resend-verification, forgot-password and logout
- Login sends device info (`installationId` from the `av_iid` cookie, platform `web`)
- Tokens live in httpOnly cookies: `av_at` (access), `av_rt` (refresh, path `/api/auth`)
- Backend errors are mapped to UI copy in `src/lib/api/errors.ts`

## Home and the backend

`GET /api/home?book=practice|real` loads everything in one call: `/account/me`, `/compliance/eligibility`, `/watchlist`, then the portfolio for the chosen mode (`/practice/account` + `/practice/portfolio`, or `/real/portfolio`), and hourly candles for the trend lines.
- Practice is blocked until the user accepts Terms and Privacy (`consent_required`). Home shows the documents from `/compliance/documents` and accepts them via `/compliance/consents`
- Then the practice account must be started (`POST /practice/account`)
- Real money stays blocked until KYC, which isn't in the app yet
- Today's change is real: holdings x (price - previousClose) from `/marketdata/prices`
- Logos come from the catalog's `logoLink` (https only)

### Wired to the backend (phases 11 to 17)

- Home: `/{book}/portfolio/summary?currency` (value, today, summary card in the display currency, falls back to USD if the backend has no rate), `/{book}/portfolio/performance?range` (chart), `/onboarding/checklist` + `/marketdata/popular` (the "Finish setting up" Home for a new real-money account), `/insights`, `/notifications/unread-count`
- Notifications: `/notifications`, mark one or all read
- Activity: `/{book}/activity` (orders, trades, deposits, withdrawals, conversions)
- Gifts: `POST /real/gifts` (token or USD cash, by email). The backend returns a claim code the sender shares
- Deposit: crypto addresses from `/real/wallets`, bank details from `/real/funding/accounts`
- Withdraw: preview, then PIN step-up (`/auth/step-up`, purpose `authorize_withdrawal`, bound to the preview's terms hash), then place, then poll until completed or failed. PIN is 6 digits (backend rule)

Mock mode (BACKEND_API_URL empty) runs every flow with sample data from `src/lib/api/sample-data.ts`, `mock-home.ts` and `mock-funding.ts`:
- Withdraw PIN `123456`. GTBank completes after a few seconds, Access Bank fails (bank rejected)
- Gift claim code `K7Q2-9XMT`

## Open items with backend and design

- Password checklist follows the backend (10+ chars, a letter, a number). Figma still says 8+, upper & lowercase
- Device code screen (`/verify-device`) reuses the code layout until Figma has one
- Rate limiting is per client IP: behind our Next.js server, the backend must trust our `X-Forwarded-For`
- Google/Apple sign in is not on the backend yet
- Personalisation answers need an endpoint
- Reset-password screen and step counter are being fixed in Figma

## Scripts

`npm run dev`, `npm run build`, `npm run start`, `npm run lint`
