# Sourcing Board

Kocreators sourcing board at https://sourcing.kocreators.com. Three columns (Pending, In Process, Paid); each card has notes and a price.

Uses the same Neon database and `devboard_users` login table as DevBoard. Cards live in `sourcing_cards`, created automatically on first use.

Environment variables: `AUTH_SECRET`, plus `DATABASE_URI` or `DATABASE_URL` (the latter is added automatically when the Neon store is connected in Vercel → Storage).
