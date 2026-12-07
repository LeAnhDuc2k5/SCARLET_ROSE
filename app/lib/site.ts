

export function siteOrigin(): string | undefined {
  const value = process.env.SITE_URL;
  if (!value)
    return undefined;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' ? u.origin : undefined;
  }
  catch {
    return undefined;
  }
}
