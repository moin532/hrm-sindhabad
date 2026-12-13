-- Self-service company sign-up: accounts must confirm their email before first sign-in.
-- Additive only; existing users default to false (no change in behaviour).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerificationRequired" BOOLEAN NOT NULL DEFAULT false;
