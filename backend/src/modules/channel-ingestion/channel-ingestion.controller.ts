import { Request, Response } from "express";
import {
  ingestChannel,
  addChannelJob,
  listChannelJobs,
  pauseChannelJob,
  runActiveChannelJobs,
} from "./channel-ingestion.service";

export async function listJobs(req: Request, res: Response): Promise<void> {
  try {
    const jobs = await listChannelJobs();
    res.json({ jobs, count: jobs.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function createJob(req: Request, res: Response): Promise<void> {
  try {
    const { channelUrl, maxVideos, maxCommentsPerVideo } = req.body as {
      channelUrl: string; maxVideos?: number; maxCommentsPerVideo?: number;
    };
    if (!channelUrl) { res.status(400).json({ error: "channelUrl required" }); return; }
    const id = await addChannelJob(channelUrl, maxVideos ?? 10, maxCommentsPerVideo ?? 50);
    res.status(201).json({ id });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function pauseJob(req: Request, res: Response): Promise<void> {
  try {
    await pauseChannelJob(req.params.id as string);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function runJobNow(req: Request, res: Response): Promise<void> {
  try {
    const { channelUrl, maxVideos, maxCommentsPerVideo } = req.body as {
      channelUrl: string; maxVideos?: number; maxCommentsPerVideo?: number;
    };
    if (!channelUrl) { res.status(400).json({ error: "channelUrl required" }); return; }
    const result = await ingestChannel(channelUrl, maxVideos ?? 10, maxCommentsPerVideo ?? 50);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function runAllDueJobs(req: Request, res: Response): Promise<void> {
  try {
    const result = await runActiveChannelJobs();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}
