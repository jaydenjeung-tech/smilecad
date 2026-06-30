-- STEP 1 of 2 — Run this ALONE first, then run 009b_add_admin_role.sql
-- PostgreSQL requires enum values to be committed before use.

alter type smilecad.user_role add value if not exists 'admin';
