/**
 * Instagram comment provider — STUB.
 *
 * TODO: Implement Instagram signal ingestion.
 *
 * Implementation options:
 *   A) Instagram Graph API (requires Facebook App + access token):
 *      - Media comments: GET /{media-id}/comments?access_token={token}
 *      - Requires INSTAGRAM_ACCESS_TOKEN in .env
 *
 *   B) Apify instagram-scraper actor (no auth needed):
 *      - actor: "apify/instagram-comment-scraper"
 *      - Requires APIFY_API_TOKEN in .env
 *
 * Suggested targets for PRIESST:
 *   - Hashtags: #PRIESST, #KURIMA, #Akonuche, #11:11
 *   - Profile: @priesttofficial (or current handle)
 */

import type { CommentProvider, IngestOptions, ScrapedComment } from "./types";

export const instagramProvider: CommentProvider = {
  name: "instagram",

  async ingest(_options: IngestOptions): Promise<ScrapedComment[]> {
    throw new Error(
      "Instagram provider is not yet implemented.\n" +
      "See providers/instagram.provider.ts for implementation options.",
    );
  },
};
