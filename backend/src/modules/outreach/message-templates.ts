/**
 * Lead Outreach Message Templates — PRIESST voice.
 *
 * Three tiers, each with a distinct purpose and tone:
 *
 *   warm    (30-59)  — community_invite
 *     Tone: "You were noticed. Come inside."
 *     Goal: Pull them from YouTube into the Telegram circle.
 *
 *   hot     (60-79)  — ambassador_invite
 *     Tone: "Real ones move differently. You're that."
 *     Goal: Recruit as a street team ambassador.
 *
 *   vip     (80-100) — vip_personal
 *     Tone: Directly from PRIESST. No performance. Just real.
 *     Goal: Deep personal relationship, exclusive access.
 *
 * Each template receives a `context` object for interpolation.
 * Templates MUST NOT reference a chat ID — they go into the body field
 * and the capture link is appended by the outreach service.
 */

import { artistProfile } from "../../config/artist.profile";

// ── Context passed to every template ─────────────────────────────────────────

export interface TemplateContext {
  displayName:    string;          // fan's display name or username
  sourceSong:     string | null;   // song they commented on / mentioned
  signalType:     string | null;   // GROWTH_HYPE, SHARE_RECOMMENDATION, etc.
  platform:       string;          // youtube, tiktok, etc.
  captureLink:    string | null;   // Telegram deep link for capture
  superfanScore:  number;
}

export type TemplateKey = "warm_invite" | "hot_ambassador" | "vip_personal";

// ── Music links ───────────────────────────────────────────────────────────────

const { spotify, audiomack, appleMusic } = artistProfile.musicLinks;

function streamBlock(): string {
  return [
    spotify    && `Spotify → ${spotify}`,
    audiomack  && `Audiomack → ${audiomack}`,
    appleMusic && `Apple Music → ${appleMusic}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ── Template builders ─────────────────────────────────────────────────────────

function warmInvite(ctx: TemplateContext): string {
  const song = ctx.sourceSong ?? "KURIMA";
  const name = ctx.displayName;

  return [
    `${name}.`,
    ``,
    `Saw your comment on ${song}. Appreciate you showing up for real music.`,
    ``,
    `PRIESST has a private circle — no noise, no algorithm, just the real community. ` +
    `Most people don't get the link. You do.`,
    ``,
    ctx.captureLink
      ? `Step inside: ${ctx.captureLink}`
      : `The circle is on Telegram. Look up @${artistProfile.name} to find it.`,
    ``,
    `Stream the project while you're here:\n${streamBlock()}`,
  ].join("\n");
}

function hotAmbassador(ctx: TemplateContext): string {
  const song = ctx.sourceSong ?? "the music";
  const name = ctx.displayName;

  return [
    `${name}.`,
    ``,
    `You've been pushing ${song} harder than most people who get paid to do it.`,
    ``,
    `PRIESST noticed. Real ones who move like you don't stay fans — they become part of ` +
    `how the movement spreads. We're building the street team right now.`,
    ``,
    `No obligations. No scripts. Just real people who rep real music because they believe in it.`,
    ``,
    ctx.captureLink
      ? `If you're in: ${ctx.captureLink}`
      : `Hit back with a reply if you're interested.`,
    ``,
    `${streamBlock()}`,
    ``,
    `— PRIESST`,
  ].join("\n");
}

function vipPersonal(ctx: TemplateContext): string {
  const song = ctx.sourceSong ?? "the music";
  const name = ctx.displayName;

  return [
    `${name}.`,
    ``,
    `I don't send this message to many people.`,
    ``,
    `You've been with ${song} from the beginning. I've seen the comments. ` +
    `I've seen you share it. That means something to me, not just as an artist — as a person.`,
    ``,
    `I'm building something that goes beyond the music. ` +
    `A close circle of people who actually get what I'm trying to do. ` +
    `You're already in that circle, you just don't know it yet.`,
    ``,
    ctx.captureLink
      ? `This is the door: ${ctx.captureLink}\n\nIt's not for everyone. It's for you.`
      : `Reach out directly. I want to talk.`,
    ``,
    `${streamBlock()}`,
    ``,
    `— PRIESST`,
  ].join("\n");
}

// ── Public API ────────────────────────────────────────────────────────────────

export function buildTemplate(key: TemplateKey, ctx: TemplateContext): string {
  switch (key) {
    case "warm_invite":    return warmInvite(ctx);
    case "hot_ambassador": return hotAmbassador(ctx);
    case "vip_personal":   return vipPersonal(ctx);
  }
}

export function templateKeyForTier(tier: string): TemplateKey {
  switch (tier) {
    case "vip":  return "vip_personal";
    case "hot":  return "hot_ambassador";
    default:     return "warm_invite";
  }
}

/** Human-readable label for each template */
export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  warm_invite:    "Community Invite (Warm)",
  hot_ambassador: "Ambassador Invite (Hot)",
  vip_personal:   "Personal from PRIESST (VIP)",
};
