import { forwardRef } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";
import {
  siInstagram,
  siFacebook,
  siFigma,
  siGithub,
  siYoutube,
  siWhatsapp,
  siDiscord,
  siNotion,
  siGoogledrive,
  siGooglecalendar,
  siTrello,
  siSpotify,
  siTiktok,
  siX,
  siPinterest,
  siGoogle,
  siApple,
} from "simple-icons";
const brands = {
  instagram: siInstagram,
  facebook: siFacebook,
  figma: siFigma,
  github: siGithub,
  youtube: siYoutube,
  whatsapp: siWhatsapp,
  discord: siDiscord,
  notion: siNotion,
  googledrive: siGoogledrive,
  googlecalendar: siGooglecalendar,
  trello: siTrello,
  spotify: siSpotify,
  tiktok: siTiktok,
  x: siX,
  pinterest: siPinterest,
  google: siGoogle,
  apple: siApple,
};
export const brandGlyphs: Record<string, LucideIcon> = {};
export const brandOptions = Object.entries(brands).map(([slug, icon]) => {
  const Component = forwardRef<SVGSVGElement, LucideProps>(
    (
      {
        size = 24,
        color = "currentColor",
        strokeWidth: _strokeWidth,
        ...props
      },
      ref,
    ) => (
      <svg
        ref={ref}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color}
        {...props}
      >
        <path d={icon.path} />
      </svg>
    ),
  );
  Component.displayName = icon.title;
  const value = `brand:${slug}`;
  brandGlyphs[value] = Component;
  return { value, label: icon.title };
});
