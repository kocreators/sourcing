# Sourcing Board

Kocreators sourcing board at https://sourcing.kocreators.com. Three columns (Pending, In Process, Paid); each card has notes and a price.

Uses the same Neon database as DevBoard. Access is controlled by `sourcing_users`: each entry is either linked to a DevBoard account (signs in with the DevBoard password) or a sourcing-only account with its own password. Admins manage this at `/admin`. On first run, DevBoard admins are given Sourcing admin access. Cards live in `sourcing_cards`. Both tables are created automatically.

Environment variables: `AUTH_SECRET`, plus `DATABASE_URI` or `DATABASE_URL` (the latter is added automatically when the Neon store is connected in Vercel → Storage).
