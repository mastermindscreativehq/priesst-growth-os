/**
 * Twitter/X comment provider — STUB.
 *
 * TODO: Implement Twitter signal ingestion.
 *
 * Implementation options:
 *   A) Twitter API v2 (requires Developer account + Bearer token):
 *      - Search tweets: GET /2/tweets/search/recent?query={q}
 *      - Requires TWITTER_BEARER_TOKEN in .env
 *
 *   B) Apify twitter-scraper actor (no auth needed):
 *      - actor: "apidojo/tweet-scraper"
 *      - Requires APIFY_API_TOKEN in .env
 *
 * Suggested search queries for PRIESST:
 *   - "#PRIESST", "#KURIMA", "#Akonuche", "#11:11PRIESST"
 *   - "PRIESST music", "KURIMA song", "Puff Puff Pass"
 */

import type { CommentProvider, IngestOptions, ScrapedComment } from "./types";

export const twitterProvider: CommentProvider = {
  name: "twitter",

  async ingest(_options: IngestOptions): Promise<ScrapedComment[]> {
    throw new Error(
      "Twitter provider is not yet implemented.\n" +
      "See providers/twitter.provider.ts for implementation options.",
    );
  },
};
