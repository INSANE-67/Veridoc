export function getSiteUrl(): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!siteUrl) {
    throw new Error("Missing environment variable: NEXT_PUBLIC_SITE_URL");
  }

  return siteUrl.replace(/\/+$/, "");
}
