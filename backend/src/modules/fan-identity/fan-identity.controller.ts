import { Request, Response } from "express";
import {
  getFanProfiles,
  getTopFans,
  getFanSignals,
  backfillFanSignalsSong,
} from "./fan-identity.service";

export async function getFanProfilesHandler(req: Request, res: Response) {
  try {
    const { platform, tier, song, limit } = req.query as Record<string, string | undefined>;
    const profiles = await getFanProfiles({
      platform: platform || undefined,
      tier:     tier     || undefined,
      song:     song     || undefined,
      limit:    limit ? Number(limit) : undefined,
    });
    res.json({ data: profiles, count: profiles.length });
  } catch (err) {
    console.error("[FanIdentity] getFanProfiles error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getTopFansHandler(req: Request, res: Response) {
  try {
    const { limit } = req.query as Record<string, string | undefined>;
    const fans = await getTopFans(limit ? Number(limit) : 20);
    res.json({ data: fans, count: fans.length });
  } catch (err) {
    console.error("[FanIdentity] getTopFans error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function backfillFanSignalsSongHandler(_req: Request, res: Response) {
  try {
    const result = await backfillFanSignalsSong();
    res.json(result);
  } catch (err) {
    console.error("[FanIdentity] backfillFanSignalsSong error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getFanSignalsHandler(req: Request, res: Response) {
  try {
    const { limit } = req.query as Record<string, string | undefined>;
    const signals = await getFanSignals({ limit: limit ? Number(limit) : undefined });
    res.json({ data: signals, count: signals.length });
  } catch (err) {
    console.error("[FanIdentity] getFanSignals error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}
