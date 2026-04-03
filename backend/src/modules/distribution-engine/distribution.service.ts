import { ContentRecommendation } from "../content-engine/content.types";
import { ProcessedSignal } from "../signal-intelligence/signal.types";
import { ScheduledPost, PostStatus, PostTrigger } from "./distribution.types";

// ── In-memory store ───────────────────────────────────────────────────────────
const postStore = new Map<string, ScheduledPost>();

// ── Helpers ───────────────────────────────────────────────────────────────────
let idCounter = 1;

function generateId(): string {
  return `dist_${Date.now()}_${idCounter++}`;
}

function fakePostId(platform: string, signalId: string): string {
  const suffix = signalId.slice(-8);
  return `${platform.toUpperCase()}_POST_${suffix}`;
}

/** Returns next optimal posting window for each platform. */
function getOptimalTime(platform: string): string {
  const optimalHour: Record<string, number> = {
    tiktok:    19, // 7 PM — peak Gen Z scroll time
    instagram: 18, // 6 PM — post-work browsing
    youtube:   15, // 3 PM — afternoon viewing
    twitter:    9, // 9 AM — morning engagement
  };
  const hour   = optimalHour[platform] ?? 18;
  const target = new Date();
  target.setHours(hour, 0, 0, 0);
  if (target <= new Date()) target.setDate(target.getDate() + 1);
  return target.toISOString();
}

/** Simulate executing a post — mark as posted, assign fake postId. */
function executePost(post: ScheduledPost): ScheduledPost {
  const updated: ScheduledPost = {
    ...post,
    status:   "posted",
    postId:   fakePostId(post.platform, post.signalId),
    postedAt: new Date().toISOString(),
  };
  postStore.set(post.id, updated);
  console.log(
    `[Distribution] POSTED → ${post.platform.toUpperCase()} | ${updated.postId} | "${post.hook.slice(0, 50)}"`
  );
  return updated;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Schedule a post manually.
 * If scheduledTime is in the past or ≤ 2 minutes away, simulate immediately.
 */
export function schedulePost(
  recommendation: ContentRecommendation,
  platform: string,
  scheduledTime: string,
  trigger: PostTrigger = "manual"
): ScheduledPost {
  // Deduplicate: one scheduled/posted post per signalId per platform
  const existing = [...postStore.values()].find(
    (p) => p.signalId === recommendation.signalId && p.platform === platform
  );
  if (existing) {
    console.log(`[Distribution] Already ${existing.status}: ${recommendation.signalId}`);
    return existing;
  }

  const id   = generateId();
  const post: ScheduledPost = {
    id,
    signalId:      recommendation.signalId,
    platform,
    hook:          recommendation.hook,
    caption:       recommendation.caption,
    hashtags:      recommendation.hashtags,
    scheduledTime,
    trigger,
    status: "scheduled",
  };

  postStore.set(id, post);
  console.log(
    `[Distribution] SCHEDULED → ${platform.toUpperCase()} | ${trigger} | ${new Date(scheduledTime).toLocaleTimeString()}`
  );

  // Simulate immediately if time is now or past
  const msUntilPost = new Date(scheduledTime).getTime() - Date.now();
  if (msUntilPost <= 2 * 60 * 1000) {
    return executePost(post);
  }

  return post;
}

/**
 * Auto-schedule high-score recommendations (finalScore > 80).
 * Called automatically when content recommendations are generated.
 */
export function autoScheduleHighScore(
  recommendations: ContentRecommendation[],
  signals: ProcessedSignal[]
): ScheduledPost[] {
  const signalMap = new Map(signals.map((s) => [s.id, s]));

  const scheduled: ScheduledPost[] = [];

  for (const rec of recommendations) {
    const signal = signalMap.get(rec.signalId);
    if (!signal || signal.finalScore <= 80) continue;

    const platform = signal.platform;
    const time     = getOptimalTime(platform);

    const post = schedulePost(rec, platform, time, "auto");
    scheduled.push(post);
  }

  if (scheduled.length > 0) {
    console.log(`[Distribution] Auto-scheduled ${scheduled.length} high-score posts`);
  }

  return scheduled;
}

/** Tick: simulate-post anything whose scheduled time has arrived. */
export function processScheduledPosts(): void {
  const now = Date.now();
  for (const post of postStore.values()) {
    if (post.status === "scheduled" && new Date(post.scheduledTime).getTime() <= now) {
      executePost(post);
    }
  }
}

export function getAllPosts(): ScheduledPost[] {
  processScheduledPosts();
  return [...postStore.values()].sort(
    (a, b) => new Date(b.scheduledTime).getTime() - new Date(a.scheduledTime).getTime()
  );
}

export function getPostSummary() {
  const all       = getAllPosts();
  const scheduled = all.filter((p) => p.status === "scheduled").length;
  const posted    = all.filter((p) => p.status === "posted").length;
  const auto      = all.filter((p) => p.trigger === "auto").length;
  const manual    = all.filter((p) => p.trigger === "manual").length;
  return { total: all.length, scheduled, posted, auto, manual };
}
