# Abyssinia Ekub · አቢሲኒያ እቁብ

A bilingual record book for Ethiopian rotating savings groups. Members contribute to a shared pot and each share wins once. **The app never holds, distributes or transfers funds.** It records payments made outside the app. It does not verify or guarantee participants.

Built with Next.js 16 App Router, React, TypeScript, Tailwind CSS, Prisma 6, PostgreSQL and next-intl. The app serves Noto Sans Ethiopic locally and remembers English or Amharic in a browser cookie.

## Local setup

Use Node.js 24, npm and a separate PostgreSQL development database. An empty Neon branch works well.

1. Install the locked dependencies with `npm ci --legacy-peer-deps`.
2. If you have no `.env` yet, copy `.env.example` to `.env`. Set `DATABASE_URL` to your database connection string. Keep the TLS settings supplied by your database provider.
3. Generate a unique `SESSION_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Save it only in `.env`. Leave `DEMO_PASSWORD` empty unless you want the optional demo.
4. Run `npx prisma generate` and `npx prisma migrate deploy`. These migrations include ledger triggers and partial unique indexes. Use the checked-in SQL migrations to preserve those safeguards.
5. Optionally follow the demo instructions below, then run `npm run dev`. Open [the app](http://localhost:3000) using the port printed by Next.js.

After schema changes, stop the development server before regenerating Prisma Client, especially on Windows where the query engine can be locked. Restart the server afterward to load the new client.

## Try the demo

Use an **empty, migrated demo database**. Choose a unique password of at least 12 characters and at most 72 UTF-8 bytes. Put it in `DEMO_PASSWORD` in the local `.env` and run `npm run seed`. The five fictional accounts share that password. Remove the variable after seeding. The login hashes remain in the demo database.

| Demo email | What to explore |
| --- | --- |
| `hana@example.invalid` | Organizer and paying member. Review a pending contribution or a membership request. |
| `abel@example.invalid` | Member with a pending payment and 1,000 ETB owed from week one. |
| `sara@example.invalid` | Week-one winner owed 1,000 ETB. Resubmit a rejected payment. |
| `dawit@example.invalid` | Member with an unpaid share and an upcoming payment reminder. |
| `lily@example.invalid` | Member with a two-share application to the public monthly group. |

The private weekly group starts with five shares at 1,000 ETB each. Sara received 4,000 ETB in the first round. The second round is due the day after seeding in Addis Ababa. The historical winner is fictional and fixed for the demo. Live draws are random.

Open two separate browser profiles to try the organizer and member views. Sign in as Hana and approve Abel’s pending submission. Refresh Abel’s dashboard to see it confirmed. Open Discover Ekubs to search for the monthly group. Toggle **አማርኛ** to check the same workflow in Amharic.

The seed runs in one transaction. A second run leaves existing demo records, passwords and history untouched. It refuses a nonempty user database without the demo marker and refuses production mode. To start fresh, use a new empty demo database. Never share a demo database with real groups.

## How the app works

- **Access.** A user organizes the groups they create and can also hold shares. The dashboard scopes payments and debts by role. Private groups require invitations. The public directory exposes only open listings with free shares and the organizer’s first name.
- **Joining.** Applicants accept the rules. Pending requests have no reserved capacity. The organizer approves or rejects requests and applicants can withdraw. A row lock serializes approvals, departures and starting.
- **Rounds.** Starting requires at least two approved shareholding members. The first due date is the start date. Monthly schedules clamp short months and return to the original day when available. Active shares can move to an approved replacement with their history.
- **Payments.** Store integer santim, display ETB. A late submission incurs the configured fee once after the due date in Addis Ababa. Reviews and corrections append entries linked by `correctsId`. Only the latest confirmed entry per share and round counts.
- **Eta.** Each unwon share is eligible, including unpaid shares. Open the active Ekub page to send heartbeats. Presence lasts 30 seconds. At or after the scheduled time a heartbeat triggers a server check. The draw runs automatically when everyone is present. After one postponement and a 30-second wait, the organizer may proceed with a public reason. The server uses `crypto.randomInt` and records the eligible shares, winner and time.
- **Payouts.** The organizer records a guarantor and the actual distribution. Prior debts reduce the winner’s payout, oldest first, up to the amount collected. Example with five 1,000 ETB shares — B misses week two and wins week three. Of 5,000 ETB collected in week three, B receives 4,000 ETB and the previous winner recovers 1,000 ETB. Recording the payout opens the next round.
- **Reminders.** The dashboard shows payments due within three calendar days, late or rejected payments and draws within 24 hours. Reminders appear in the app only.

## Receipts and payment proof

Apply the Evidence migration and regenerate Prisma Client before using uploads. Optional JPEG and PNG files (up to 800 KiB and 16 megapixels) are re-encoded as JPEG and stored in PostgreSQL. Only the original submitter and organizer can retrieve proof. Proof remains in the database after review, including rejected attempts. Include it in storage planning and backup access controls.

The dashboard links to personal receipts for confirmed submissions, including completed rounds. Reversals remove the live receipt. Use the print dialog to save a PDF. The calendar switch on the dashboard changes displayed dates across the app. Start dates and monthly schedules still use Gregorian dates.

## Password recovery

Open /forgot-password from the login page. Set RESEND_API_KEY and RESET_FROM (a verified Resend sender) in the server environment and restart to enable email. Requests return the same response for registered and unknown addresses. A new code replaces the previous one, at most once a minute. Codes expire after 15 minutes. A successful reset invalidates earlier sessions.

For local recovery, a trusted administrator with database access can run `npm run recover` in a private interactive terminal. Verify account ownership first. Enter the registered address, then paste the code into the reset page with that address. Keep codes out of logs and chats. The command uses the database configured in .env.

## Administration

Set ADMIN_USER_IDS in the server environment to a comma-separated list of existing User IDs and restart Next.js. Leave empty to disable platform access. The Profile page links authorized users to /admin. This access exposes account names, email addresses and group metadata. Administrators can end non-admin sessions and invalidate pending reset codes. They can remove reported draft listings from Discover or restore previously hidden listings. These listing changes are recorded in AuditLog and leave group membership and ledgers intact.

## Connection handling

For Neon, the application defaults to three connections per Prisma client, a 90-second idle lifetime, 20 seconds to connect and 30 seconds waiting for the pool. Explicit DATABASE_URL parameters override the defaults. Restart the dev server after a pool configuration change. Selected independent reads retry once on a transient connection failure. Writes and transactions are never automatically replayed.

## Installation, invitations and profiles

Serve over HTTPS for installation on phones. Use the install button where offered or follow the browser instructions under Profile. The offline notice works after the service worker activates. Account data and financial operations require a live connection.

Organizers can expand the invitation QR code on draft Ekubs. It encodes the current origin and the private invitation path locally. Use a phone-accessible HTTPS address instead of localhost for cross-device tests. Treat the QR code like the private link.

Profile edits allow a name, optional phone number and optional JPEG or PNG (800 KiB, 16 megapixels). Photos are cropped to 256 pixels square. Phone numbers and photos are private to the signed-in account in the UI.

## Checks

| Command | Coverage |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` | Unit tests including authentication, permissions, ETB math, dates, reminder windows, eligibility, balances and bilingual UI coverage |
| `npm run test:integration` | PostgreSQL checks including concurrent confirmations, approvals, draws, payouts, transfers, privacy and seed repeatability |
| `npm run build` | Production compilation, route generation and TypeScript |
| `npm start` | Serve the production build locally |

Integration tests use `DATABASE_URL` from `.env`. Run them against a development database with permission to create schemas. Each suite creates a randomly named schema, applies the migrations and drops only its own schema in cleanup. Run an individual suite with `node --env-file=.env tests/ledger.integration.mjs`, replacing the filename as needed.

## Deployment

See [Deployment notes](DEPLOYMENT.md) for release commands, environment variables, smoke tests and operational limits.
