ALTER TABLE "Organization" ALTER COLUMN "cookiePolicyVersion" SET DEFAULT 3;
ALTER TABLE "Organization" ALTER COLUMN "cookiePolicyContent" SET DEFAULT 'Usamos cookies necessários para autenticação, segurança e registro das preferências. Com sua autorização, o PostHog mede visitas, nomes e categorias dos links públicos acessados, redes sociais e uso dos controles. Na página pública, coordenadas de cliques formam um mapa visual. Não enviamos conteúdo de formulários, destinos ou conteúdo de links pessoais. Você pode desativar as estatísticas nas preferências de cookies.';

-- Renew consent before named interactions and click coordinates; preserve custom policies.
UPDATE "Organization"
SET "cookiePolicyVersion" = "cookiePolicyVersion" + 1,
    "version" = "version" + 1,
    "cookiePolicyContent" = CASE
      WHEN "cookiePolicyContent" = 'Usamos cookies necessários para autenticação, segurança e registro das preferências. Com sua autorização, usamos o PostHog para medir visitas, navegação e cliques. As estatísticas são opcionais e podem ser desativadas a qualquer momento nas preferências de cookies.'
      THEN 'Usamos cookies necessários para autenticação, segurança e registro das preferências. Com sua autorização, o PostHog mede visitas, nomes e categorias dos links públicos acessados, redes sociais e uso dos controles. Na página pública, coordenadas de cliques formam um mapa visual. Não enviamos conteúdo de formulários, destinos ou conteúdo de links pessoais. Você pode desativar as estatísticas nas preferências de cookies.'
      ELSE "cookiePolicyContent"
    END;
