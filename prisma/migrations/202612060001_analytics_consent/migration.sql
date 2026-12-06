ALTER TABLE "Organization" ALTER COLUMN "cookiePolicyVersion" SET DEFAULT 2;
ALTER TABLE "Organization" ALTER COLUMN "cookiePolicyContent" SET DEFAULT 'Usamos cookies necessários para autenticação, segurança e registro das preferências. Com sua autorização, usamos o PostHog para medir visitas, navegação e cliques. As estatísticas são opcionais e podem ser desativadas a qualquer momento nas preferências de cookies.';

-- Previous acknowledgments covered necessary cookies only; ask again before analytics.
-- Preserve custom policy text written by each organization.
UPDATE "Organization"
SET "cookiePolicyVersion" = "cookiePolicyVersion" + 1,
    "version" = "version" + 1,
    "cookiePolicyContent" = CASE
      WHEN "cookiePolicyContent" = 'Usamos apenas cookies necessários para autenticação, segurança e registro das preferências. Não utilizamos cookies de publicidade ou analytics.'
      THEN 'Usamos cookies necessários para autenticação, segurança e registro das preferências. Com sua autorização, usamos o PostHog para medir visitas, navegação e cliques. As estatísticas são opcionais e podem ser desativadas a qualquer momento nas preferências de cookies.'
      ELSE "cookiePolicyContent"
    END;
