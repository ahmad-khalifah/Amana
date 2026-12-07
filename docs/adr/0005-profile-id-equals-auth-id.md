# ADR-0005: profiles.id equals the Supabase Auth user id

Status: Accepted (decision 4) · Date: 2026-12-07

The specification's `users` entity is `public.profiles`, keyed by `auth.users.id`. A trigger creates the profile when the Auth user is created. There is no separate `auth_user_id` column, which removes a join and a class of mismatch bugs.
`on delete restrict`: an Auth user with financial history cannot be hard-deleted; accounts are closed by anonymising personal data.
