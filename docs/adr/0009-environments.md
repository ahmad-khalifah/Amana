# ADR-0009: A separate Supabase organisation for Amana

Status: Accepted (decision 8) · Date: 2026-12-07

Amana gets its own Supabase organisation. The Free plan allows two active projects across every organisation a person owns, so `connectly-staging` is paused to make room. Move the Amana organisation to Pro before partner demos: free projects pause after a week without activity.
Environments: local (Supabase CLI), preview (Vercel, shares staging database), staging (`amana-staging`, demo mode), production (later, separate project, only with approval).
