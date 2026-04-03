import { Request, Response } from "express";
import { getRealSignals } from "../modules/signal-intelligence/signal.service";
import { processSignals } from "../modules/signal-intelligence/signal.processor";
import { generateRecommendations } from "../modules/content-engine/content.generator";
import {
  schedulePost,
  getAllPosts,
  getPostSummary,
} from "../modules/distribution-engine/distribution.service";

export async function scheduleSinglePost(req: Request, res: Response): Promise<void> {
  const { signalId, platform, scheduledTime } = req.body as {
    signalId: string;
    platform: string;
    scheduledTime?: string;
  };

  if (!signalId || !platform) {
    res.status(400).json({ success: false, error: "signalId and platform are required" });
    return;
  }

  // Fetch recommendations from cache (instant after first load)
  const raw             = await getRealSignals();
  const processed       = processSignals(raw);
  const highScore       = processed.filter((s) => s.finalScore > 70);
  const recommendations = await generateRecommendations(highScore);

  const recommendation = recommendations.find((r) => r.signalId === signalId);
  if (!recommendation) {
    res.status(404).json({ success: false, error: `No recommendation found for signalId: ${signalId}` });
    return;
  }

  const time = scheduledTime ?? new Date(Date.now() + 60 * 60 * 1000).toISOString(); // default: 1h from now
  const post = schedulePost(recommendation, platform, time, "manual");

  res.json({
    success:       true,
    status:        post.status,
    scheduledTime: post.scheduledTime,
    postId:        post.postId,
    data:          post,
  });
}

export function getDistributionQueue(req: Request, res: Response): void {
  const posts     = getAllPosts();
  const summary   = getPostSummary();
  const platforms = [...new Set(posts.map((p) => p.platform))];

  res.json({
    success: true,
    summary: { ...summary, platforms },
    data:    posts,
  });
}
