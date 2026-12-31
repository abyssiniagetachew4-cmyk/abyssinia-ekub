# Deploying Abyssinia Ekub

Use a Node.js 24 host that supports Next.js server rendering, Server Actions, cookies and the Prisma PostgreSQL client. The app requires a running server.

## Prepare the environment

- To enable recovery emails, configure `RESEND_API_KEY` and a verified sender in `RESET_FROM`. Test delivery on staging. For manual recovery, follow the [ownership verification and reset procedure](README.md#password-recovery).
- Set `ADMIN_USER_IDS` to the comma-separated IDs of trusted existing accounts. Leave it empty to disable platform administration. Restart the server after changing these settings.

- Use separate development, preview and production databases. Keep demo accounts and test schemas out of production.
- Configure `DATABASE_URL` and `SESSION_SECRET` as private runtime environment variables. Keep the same signing secret across replicas and use different secrets for each environment. Changing the secret signs everyone out.
- Leave `DEMO_PASSWORD` unset. Keep database credentials and secrets out of source control, client bundles and build logs.
- Serve the app over HTTPS. Session cookies are secure, HTTP-only and valid for seven days. Preserve the public host and protocol through any reverse proxy.
- Use a database connection limit appropriate to the number of application instances. Use a direct connection for the migration job if required by your connection pooler.

## Release

1. Run lint, unit tests and database integration tests against a disposable development database.
2. Build the release on the target platform with the locked dependencies and Prisma engine.

```sh
npm ci --legacy-peer-deps
npx prisma generate
npm run build
```

3. Check the target database, review pending SQL, and confirm a restore point exists. Apply migrations once per release from a trusted deployment job with the target connection.

```sh
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

An initial status check can return a nonzero exit code when migrations are pending. Investigate unexpected drift or failed migrations before proceeding. Avoid database resets and schema pushes. The SQL migrations install the ledger’s append-only trigger and uniqueness constraints.

4. Start the built server with `npm start` and the host’s assigned `PORT`, or use the hosting platform’s Next.js runtime. For managed builds, configure the install and build commands above and keep the migration job separate.

## Verify and operate

- Check the public directory, both languages and signed-out dashboard redirect. Confirm sign-in and sign-out over HTTPS. Test private access, payment review, a draw and payout on staging using separate accounts.
- Watch application errors, database connection usage, failed migrations and response times. Avoid logging credentials, session tokens, invitations and payment references.
- If a release fails, switch back to a compatible build. Preserve the ledger. Use a reviewed forward migration for schema fixes and test restoration on a separate branch before any database recovery.

## Current limits

Presence and draw checks run when an active Ekub page sends a heartbeat. No background scheduler runs draws while everyone is offline. Dashboard reminders are in-app only. The app does not verify participant identities.

Before launch, assign someone to review flagged groups in `/admin`, handle support requests and monitor abuse. Administrators can hide reported draft listings from Discover. This leaves memberships and ledgers intact. On staging, verify that ordinary members cannot access the console and that an administrator can hide and restore a reported draft. Test database backup restoration separately.
