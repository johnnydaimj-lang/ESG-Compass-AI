import { createHash } from "node:crypto";
import { publicActivityUrl, type ActivityDocumentCheck } from "./knowledge-activities";

const MAX_BYTES = 20 * 1024 * 1024;
// Anonymous GET only. Redirects remain within explicitly reviewed publisher hosts.
export async function checkActivityDocument(url: string, allowedHosts: readonly string[], checkedOn: string, fetcher: typeof fetch = fetch): Promise<ActivityDocumentCheck> {
  const result: ActivityDocumentCheck = { url, checkedOn, anonymous: true };
  // One deadline covers redirects and the complete, size-capped transfer.
  // Large official reports can return headers promptly but need >20s to finish.
  const signal = AbortSignal.timeout(360_000);
  const allowed = (s: string) => publicActivityUrl(s) && allowedHosts.includes(new URL(s).hostname);
  try {
    let target = url;
    for (let redirects = 0; redirects <= 3; redirects++) {
      if (!allowed(target)) throw new Error("Unreviewed document host or URL");
      const response = await fetcher(target, { redirect: "manual", signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get("location");
        if (!location || redirects === 3) throw new Error("Invalid or excessive redirects");
        target = new URL(location, target).href; continue;
      }
      result.finalUrl = target; result.httpStatus = response.status; result.contentType = response.headers.get("content-type");
      if (response.status !== 200 || !/^(?:application\/pdf|application\/octet-stream)(?:;|$)/i.test(result.contentType || "")) {
        await response.body?.cancel(); throw new Error("Not a publicly downloadable PDF");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Empty body");
      const chunks: Uint8Array[] = []; let size = 0;
      try {
        for (;;) {
          const part = await reader.read(); if (part.done) break;
          size += part.value.length;
          result.bytes = size;
          if (size > MAX_BYTES) throw new Error("Document exceeds 20 MiB limit");
          chunks.push(part.value);
        }
      } finally { await reader.cancel(); }
      const bytes = Buffer.concat(chunks);
      result.bytes = size; result.pdfSignature = bytes.subarray(0, 5).toString() === "%PDF-";
      if (!result.pdfSignature || size < 1024 || !bytes.subarray(-2048).includes(Buffer.from("%%EOF"))) throw new Error("Invalid or truncated PDF");
      result.sha256 = createHash("sha256").update(bytes).digest("hex");
      return result;
    }
    throw new Error("Unresolved redirect");
  } catch (error) {
    return { ...result, sha256: null, error: error instanceof Error ? error.message : "Download failed" };
  }
}
