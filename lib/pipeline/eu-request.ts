// A failing query must not discard successful queries. Never broaden the search on failure.
export async function fetchEuQuery(url: URL, timeoutMs = 30000, fetcher: typeof fetch = fetch): Promise<unknown[]> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetcher(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) {
        const error = new Error(`EU Press Corner HTTP ${response.status}`);
        if (response.status < 500 && response.status !== 429) throw Object.assign(error, { permanent: true });
        throw error;
      }
      const payload = await response.json();
      if (!Array.isArray(payload.docuLanguageListResources)) throw Object.assign(new Error("EU Press Corner invalid response"), { permanent: true });
      return payload.docuLanguageListResources;
    } catch (error) {
      lastError = error;
      if ((error as { permanent?: boolean })?.permanent) break;
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
  }
  throw lastError;
}
