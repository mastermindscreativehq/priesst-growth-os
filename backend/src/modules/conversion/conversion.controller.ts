import { Request, Response } from "express";
import { trackStreamEvent, getConversionSummary } from "./conversion.service";
import { getDestinationUrl } from "./song.map";
import { invalidateVariantCache } from "../optimization/variant-cache.service";

// ── POST /api/conversion/track ────────────────────────────────────────────────
export async function trackConversionHandler(req: Request, res: Response): Promise<void> {
  const {
    fanId, sourcePlatform, entryKeyword,
    sequenceKey, stepKey, destination,
    destinationType, songKey, notes,
  } = req.body as Record<string, string | undefined>;

  if (!destination || !destinationType) {
    res.status(400).json({ success: false, error: "destination and destinationType are required" });
    return;
  }

  try {
    const event = await trackStreamEvent({
      fanId, sourcePlatform, entryKeyword,
      sequenceKey, stepKey,
      destination,
      destinationType,
      songKey, notes,
    });
    res.json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/conversion/summary ───────────────────────────────────────────────
export async function getConversionSummaryHandler(_req: Request, res: Response): Promise<void> {
  try {
    const summary = await getConversionSummary();
    res.json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /r/:destination/:fanId/:songKey  (redirect + track) ──────────────────
// Query params: ?seq=<sequenceKey>&step=<stepKey>

/** Safely coerce an Express query value to string | undefined */
function qs(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  if (Array.isArray(v) && typeof v[0] === "string") return (v[0] as string) || undefined;
  return undefined;
}

export async function redirectAndTrackHandler(req: Request, res: Response): Promise<void> {
  const params      = req.params as Record<string, string>;
  const destination = params.destination;
  const fanId       = params.fanId;
  const songKey     = params.songKey;
  const sequenceKey = qs(req.query.seq);
  const stepKey     = qs(req.query.step);

  // ── Log every incoming redirect hit immediately ────────────────────────────
  console.log("[Conversion] /r hit —", {
    destination,
    fanId:       fanId       ?? "none",
    songKey:     songKey     ?? "none",
    sequenceKey: sequenceKey ?? "none",
    stepKey:     stepKey     ?? "none",
  });

  const url = getDestinationUrl(destination);
  if (!url) {
    console.warn(`[Conversion] Unknown destination: "${destination}" — no redirect URL found`);
    res.status(404).json({ success: false, error: `Unknown destination: ${destination}` });
    return;
  }

  console.log(`[Conversion] Destination URL resolved: ${url}`);

  // ── Insert stream_event fire-and-forget — redirect is instant ─────────────
  const resolvedFanId = fanId && fanId !== "anonymous" ? fanId : undefined;
  trackStreamEvent({
    fanId:           resolvedFanId,
    destination,
    destinationType: "stream",
    songKey:         songKey || undefined,
    sequenceKey,
    stepKey,
    sourcePlatform:  "tracked_link",
  })
    .then(() => {
      invalidateVariantCache(); // new click → variant performance has changed
      console.log(`[Conversion] ✅ stream_event inserted: fan=${resolvedFanId ?? "anon"} dest=${destination} song=${songKey ?? "—"}`);
    })
    .catch((err) => {
      console.error("[Conversion] ❌ stream_event insert failed:", (err as Error).message);
    });

  res.redirect(302, url);
}
