import type { Metadata } from "next";

export const SITE_NAME = "Mouthful";
export const SITE_TEXT = "A free party game in your browser. Take a scene, voice it with your friends, and watch what you made.";

/** Link previews need a full address. Railway supplies its own; set NEXT_PUBLIC_SITE_URL for a custom domain. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "http://localhost:3000");

const image = {
  url: "/preview.png",
  width: 1200,
  height: 630,
  alt: "Mouthful in large letters over red and amber liquid. Take a scene, voice it with your friends, and watch what you made.",
};

/** Everything a search result or a shared link shows. Rooms and accounts stay out of search. */
export function pageMeta({ title, text = SITE_TEXT, path, hidden }: { title?: string; text?: string; path?: string; hidden?: boolean }): Metadata {
  const full = title ? `${title} · ${SITE_NAME}` : `${SITE_NAME}: dub a scene with your friends`;
  return {
    title: { absolute: full },
    description: text,
    ...(path ? { alternates: { canonical: path } } : {}),
    robots: hidden ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en", title: full, description: text, images: [image], ...(path ? { url: path } : {}) },
    twitter: { card: "summary_large_image", title: full, description: text, images: [image] },
  };
}
