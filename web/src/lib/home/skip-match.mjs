import { normalizeUrl } from "../core/url-key.mjs";
import { queueInboxSkip } from "../inbox-skip-client.mjs";

/**
 * Whether a posting has an Inbox row. Compared by posting, not by link: scan
 * history keeps tracking tags (`?utm_source=api`) that the row drops.
 * @param {{ url: string }[]} inbox
 * @returns {(url: string) => boolean}
 */
export function inboxLookup(inbox) {
  const keys = new Set(inbox.map((job) => normalizeUrl(job.url)));
  return (url) => keys.has(normalizeUrl(url));
}

/**
 * Take a match off Today for good: its Inbox row is marked skipped, which also
 * keeps it out of every later list of matches. A match with no row gets one first.
 * @param {Map<string, Promise<void>>} chains
 * @param {{ url: string }} offer
 * @param {boolean} inInbox
 * @param {typeof fetch} [request]
 */
export async function skipMatch(chains, offer, inInbox, request = fetch) {
  if (!inInbox) {
    const response = await request("/api/explore/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offers: [offer] }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.error) throw new Error(result?.error || "Could not save the skip.");
  }
  await queueInboxSkip(chains, offer.url, true, request);
}
