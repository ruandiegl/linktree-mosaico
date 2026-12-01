-- Sparse personal preferences. Existing inclusions, versions and order remain intact.
ALTER TABLE "Dashboard" ADD COLUMN "homeOverrides" JSONB NOT NULL DEFAULT '{}';
