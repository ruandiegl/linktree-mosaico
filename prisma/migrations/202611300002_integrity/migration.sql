ALTER TABLE "Session" ADD COLUMN "recentRefreshTokens" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "User" ADD COLUMN "disabledAt" TIMESTAMPTZ;
ALTER TABLE "DashboardItem" ADD CONSTRAINT "dashboard_item_one_destination" CHECK (("catalogLinkId" IS NULL) <> ("personalLinkId" IS NULL));
ALTER TABLE "LinkTag" ADD CONSTRAINT "link_tag_one_destination" CHECK (("catalogLinkId" IS NULL) <> ("personalLinkId" IS NULL));
CREATE UNIQUE INDEX "one_active_owner" ON "Membership" ("organizationId") WHERE role = 'OWNER' AND status = 'ACTIVE';
CREATE UNIQUE INDEX "one_pending_invite" ON "Invite" ("organizationId", "emailNormalized") WHERE status = 'PENDING';
CREATE UNIQUE INDEX "one_default_catalog_section" ON "CatalogSection" ("organizationId") WHERE "isDefault";
CREATE UNIQUE INDEX "one_default_dashboard_section" ON "DashboardSection" ("dashboardId") WHERE "isDefault";
CREATE UNIQUE INDEX "official_tag_name" ON "Tag" ("organizationId", "normalizedName") WHERE "ownerMembershipId" IS NULL;
CREATE UNIQUE INDEX "personal_tag_name" ON "Tag" ("ownerMembershipId", "normalizedName") WHERE "ownerMembershipId" IS NOT NULL;
ALTER TABLE "DashboardSection" ADD CONSTRAINT "dashboard_section_position" UNIQUE ("dashboardId", position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "DashboardItem" ADD CONSTRAINT "dashboard_item_position" UNIQUE ("dashboardSectionId", position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "CatalogSection" ADD CONSTRAINT "catalog_section_position" UNIQUE ("organizationId", position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "CatalogLink" ADD CONSTRAINT "catalog_link_position" UNIQUE ("organizationId", position) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX "session_retention" ON "Session" ("expiresAt");
CREATE INDEX "outbox_pending" ON "OutboxMessage" (status, "nextAttemptAt");
CREATE INDEX "membership_user" ON "Membership" ("userId");
CREATE INDEX "catalog_responsible" ON "CatalogLink" ("responsibleMembershipId");
CREATE INDEX "audit_actor" ON "AuditEvent" ("actorUserId", "createdAt");
CREATE INDEX "asset_owner" ON "Asset" ("ownerMembershipId");

-- Scope invariants that cannot be expressed by Prisma's optional foreign keys.
CREATE FUNCTION enforce_link_scope() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE org uuid; owner uuid; scope_org uuid; scope_owner uuid;
BEGIN
  IF TG_TABLE_NAME = 'DashboardItem' THEN
    SELECT m."organizationId", m.id INTO org, owner FROM "Dashboard" d JOIN "Membership" m ON m.id = d."membershipId" WHERE d.id = NEW."dashboardId";
    IF NOT EXISTS (SELECT 1 FROM "DashboardSection" s WHERE s.id = NEW."dashboardSectionId" AND s."dashboardId" = NEW."dashboardId") THEN RAISE EXCEPTION 'invalid dashboard scope' USING ERRCODE = '23514'; END IF;
    IF NEW."catalogLinkId" IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM "CatalogLink" l WHERE l.id = NEW."catalogLinkId" AND l."organizationId" = org) THEN RAISE EXCEPTION 'invalid catalog scope' USING ERRCODE = '23514'; END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM "PersonalLink" l WHERE l.id = NEW."personalLinkId" AND l."ownerMembershipId" = owner) THEN RAISE EXCEPTION 'invalid personal scope' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'LinkTag' THEN
    SELECT t."organizationId", t."ownerMembershipId" INTO scope_org, scope_owner FROM "Tag" t WHERE t.id = NEW."tagId";
    IF NEW."catalogLinkId" IS NOT NULL THEN
      IF scope_owner IS NOT NULL OR NOT EXISTS (SELECT 1 FROM "CatalogLink" l WHERE l.id = NEW."catalogLinkId" AND l."organizationId" = scope_org) THEN RAISE EXCEPTION 'invalid official tag scope' USING ERRCODE = '23514'; END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM "PersonalLink" l JOIN "Membership" m ON m.id = l."ownerMembershipId" WHERE l.id = NEW."personalLinkId" AND m.id = scope_owner AND m."organizationId" = scope_org) THEN RAISE EXCEPTION 'invalid personal tag scope' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'CatalogLink' THEN
    IF NOT EXISTS (SELECT 1 FROM "CatalogSection" s WHERE s.id = NEW."sectionId" AND s."organizationId" = NEW."organizationId") OR NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m.id = NEW."responsibleMembershipId" AND m."organizationId" = NEW."organizationId") THEN RAISE EXCEPTION 'invalid official link scope' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "dashboard_item_scope" BEFORE INSERT OR UPDATE ON "DashboardItem" FOR EACH ROW EXECUTE FUNCTION enforce_link_scope();
CREATE TRIGGER "link_tag_scope" BEFORE INSERT OR UPDATE ON "LinkTag" FOR EACH ROW EXECUTE FUNCTION enforce_link_scope();
CREATE TRIGGER "catalog_link_scope" BEFORE INSERT OR UPDATE ON "CatalogLink" FOR EACH ROW EXECUTE FUNCTION enforce_link_scope();
