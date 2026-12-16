# UK Assignments Help — full-stack deployment starter

This project retains the existing Assignment Reminder interface and adds server-side username/password authentication plus PostgreSQL-backed shared task storage.

## Required services
- A Node.js hosting service (Render, Railway, Fly.io, or another Node host)
- A PostgreSQL database

## Configure
1. Create a PostgreSQL database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`. Use a long unique password and a randomly generated session secret. Never commit `.env`.
3. Install dependencies with `npm install`.
4. Start with `npm start`.
6. Set the same environment variables in your hosting provider and deploy this folder/repository.
7. Once deployed on HTTPS, connect your domain in the hosting provider's domain settings and update DNS at your registrar.

The first startup creates the administrator account from `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Changing those environment variables later does not change an already-created account; use a proper account-management process before production use.

## Important notes
- Assignment records are stored in PostgreSQL and scoped to the signed-in administrator.
- Session cookies are HttpOnly and secure in production; the app should be served over HTTPS.
- The old browser-local records are not automatically imported. Export/retain a backup from the old browser before switching. A migration/import step should be completed before putting existing business data into production.
- The legacy Account & Backup page in the original interface still needs its Google-specific controls replaced with server backup/export controls before final production release.
- Add rate limiting, CSRF protection, password reset, account-management UI, automated database backups, and a tested restore procedure before using with sensitive or business-critical records.


Security: these credentials were supplied in chat. Change the password to a new unique value after initial setup, and do not share the configured environment file. The credentials are not active until the backend and PostgreSQL database are deployed.
