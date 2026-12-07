

/** Public server reads retain RLS, no-store caching and the existing timeout. */
export function getSupabaseServerConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Missing Supabase configuration');
  return { url, key };
}

export function fetchSupabasePublic(endpoint: string | URL, key: string) {
  return fetch(endpoint, {
    headers: { apikey: key },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
}
