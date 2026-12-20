import crypto from "crypto";

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");

  return base || "media-belajar";
}

export function generateProjectSlug(title: string): string {
  const base = slugifyTitle(title);
  const suffix = crypto.randomBytes(3).toString("hex").slice(0, 5);
  return `${base}-${suffix}`;
}

export function isValidSlug(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 64 && SLUG_REGEX.test(slug);
}
