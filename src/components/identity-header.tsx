import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import {
  socialLinks as defaultSocialLinks,
  type SocialLink,
} from "@/lib/social-links";
import { linkIcon } from "@/components/common";
import { captureSocialClick } from "@/lib/analytics";
export function IdentityHeader({
  name = "Mosaico & Co.",
  description = "Gerar vendas é o nosso trabalho.",
  logoUrl = "/brand/mosaico-logo.svg",
  logoLightUrl = logoUrl,
  socialLinks = defaultSocialLinks,
  analyticsPublic = false,
}: {
  name?: string;
  description?: string;
  logoUrl?: string;
  logoLightUrl?: string;
  socialLinks?: SocialLink[];
  analyticsPublic?: boolean;
}) {
  const { resolvedTheme } = useTheme();
  return (
    <header className="linktree-profile">
      <h1>
        <img
          className={cn(
            "official-logo",
            resolvedTheme === "light" &&
              logoLightUrl.startsWith("/brand/") &&
              "logo-on-orange",
          )}
          src={resolvedTheme === "dark" ? logoUrl : logoLightUrl}
          alt={name}
          width="270"
          height="42"
        />
      </h1>
      <p className="profile-handle">{name}</p>
      <p className="profile-description">{description}</p>
      {socialLinks.length > 0 && (
        <nav className="profile-socials" aria-label="Redes sociais">
          {socialLinks.map(({ name: network, url, icon }, index) => {
            const Icon = linkIcon(icon);
            const demonstration = new URL(url).hostname === "example.com";
            return (
              <Button
                key={`${network}-${index}`}
                asChild
                variant="outline"
                size="icon-touch"
                className="rounded-full"
              >
                <a
                  href={url}
                  data-analytics-link={analyticsPublic ? "" : undefined}
                  onClick={() =>
                    analyticsPublic && captureSocialClick(network, index + 1)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                  aria-label={`${network} (${demonstration ? "demonstração, " : ""}abre em nova aba)`}
                  title={
                    demonstration
                      ? `${network} — link de demonstração`
                      : network
                  }
                >
                  <Icon aria-hidden="true" />
                </a>
              </Button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
