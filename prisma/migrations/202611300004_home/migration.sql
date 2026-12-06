ALTER TABLE "CatalogLink" ADD COLUMN "visibility" TEXT NOT NULL DEFAULT 'PRIVATE',
ADD COLUMN "showOnHomepage" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CatalogLink" ADD CONSTRAINT "CatalogLink_visibility_check" CHECK ("visibility" IN ('PRIVATE', 'PUBLIC'));
CREATE INDEX "CatalogLink_home_idx" ON "CatalogLink"("organizationId", "showOnHomepage", "visibility", "archivedAt", "position");
