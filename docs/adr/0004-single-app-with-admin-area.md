# ADR-0004: One Next.js app with a protected /admin area

Status: Accepted (decision 3) · Date: 2026-12-07

Customers and staff share one application. The admin area is protected three times: `requireRole()` on the server, Row Level Security policies that require a staff role, and an MFA (`aal2`) session checked inside the database. Hiding links is never a control.
Before production, the admin area moves to its own subdomain.
