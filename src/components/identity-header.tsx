import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { socialLinks } from "@/lib/social-links";
export function IdentityHeader({
  name = "Mosaico & Co.",
  description = "Gerar vendas é o nosso trabalho.",
  logoUrl = "/brand/mosaico-logo.svg",
  logoLightUrl = logoUrl,
}: {
  name?: string;
  description?: string;
  logoUrl?: string;
  logoLightUrl?: string;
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
      <nav className="profile-socials" aria-label="Redes sociais">
        {socialLinks.map(({ name: network, url, icon: Icon }) => (
          <Button
            key={network}
            asChild
            variant="outline"
            size="icon-touch"
            className="rounded-full"
          >
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              aria-label={`${network} (demonstração, abre em nova aba)`}
              title={`${network} — link de demonstração`}
            >
              <Icon aria-hidden="true" />
            </a>
          </Button>
        ))}
      </nav>
    </header>
  );
}
