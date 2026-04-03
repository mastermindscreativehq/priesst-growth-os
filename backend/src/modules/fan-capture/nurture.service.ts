/**
 * Nurture sequence scaffold.
 *
 * No scheduler yet — this is the structure for Phase 2 automation.
 * Each sequence has 3 steps: welcome → story/context → streaming CTA.
 *
 * delayHours: how long after previous step to send the next message.
 */
import { artistProfile } from "../../config/artist.profile";

export type NurtureStepType = "welcome" | "story" | "cta";

export interface NurtureStep {
  step:        number;
  type:        NurtureStepType;
  delayHours:  number;
  message:     string;
}

export interface NurtureSequence {
  keyword:  string;   // the entry keyword that triggers this sequence
  song:     string;   // the song being pushed
  angle:    string;   // emotional angle
  steps:    NurtureStep[];
}

const spotify   = artistProfile.musicLinks.spotify    ?? "";
const audiomack = artistProfile.musicLinks.audiomack  ?? "";

const streamLine = [spotify && `Spotify: ${spotify}`, audiomack && `Audiomack: ${audiomack}`]
  .filter(Boolean)
  .join("\n");

// ── Sequence definitions ──────────────────────────────────────────────────────

export const NURTURE_SEQUENCES: NurtureSequence[] = [
  {
    keyword: "KURIMA",
    song:    "KURIMA",
    angle:   "struggle",
    steps: [
      {
        step:       1,
        type:       "welcome",
        delayHours: 0,
        message:
          `You came in through KURIMA.\n\n` +
          `That's the right door.\n\n` +
          `PRIESST built this EP for everyone who's still in the process — ` +
          `still watering seeds that haven't broken through yet.\n\n` +
          `The EP is ready when you are:\n${streamLine}`,
      },
      {
        step:       2,
        type:       "story",
        delayHours: 24,
        message:
          `KURIMA means "to cultivate" — to tend something even when you can't see it growing.\n\n` +
          `PRIESST wrote this EP during a season where nothing was working on the surface. ` +
          `Every track is a chapter of that season.\n\n` +
          `Which track hit different for you? Reply and let him know.`,
      },
      {
        step:       3,
        type:       "cta",
        delayHours: 72,
        message:
          `If KURIMA made sense to you — share it with one person who needs it.\n\n` +
          `Not for streams. For them.\n\n` +
          `${streamLine}\n\n` +
          `More from PRIESST coming soon.`,
      },
    ],
  },

  {
    keyword: "11:11",
    song:    "11:11",
    angle:   "faith",
    steps: [
      {
        step:       1,
        type:       "welcome",
        delayHours: 0,
        message:
          `11:11.\n\n` +
          `If you came in here, you know what that means.\n\n` +
          `PRIESST made this for the moments you're still believing in something ` +
          `you can't fully see yet. Faith, not religion — trust.\n\n` +
          `Listen here:\n${streamLine}`,
      },
      {
        step:       2,
        type:       "story",
        delayHours: 24,
        message:
          `PRIESST wrote 11:11 after a conversation that changed the direction of everything.\n\n` +
          `He doesn't talk about it much — but it's in the music. ` +
          `If you listen close, you'll hear it.\n\n` +
          `What does 11:11 mean to you? Reply — he reads these.`,
      },
      {
        step:       3,
        type:       "cta",
        delayHours: 72,
        message:
          `Whatever you've been asking for at 11:11 — keep asking.\n\n` +
          `Let this be the soundtrack to that season:\n${streamLine}\n\n` +
          `PRIESST is building something real. You're part of it now.`,
      },
    ],
  },

  {
    keyword: "AKONUCHE",
    song:    "Akonuche",
    angle:   "family",
    steps: [
      {
        step:       1,
        type:       "welcome",
        delayHours: 0,
        message:
          `Akonuche — "what is greater than this?"\n\n` +
          `PRIESST's answer: the people who stayed.\n\n` +
          `This one was written for someone specific. ` +
          `You probably know who yours is too.\n\n` +
          `Listen:\n${streamLine}`,
      },
      {
        step:       2,
        type:       "story",
        delayHours: 24,
        message:
          `There's always one person who showed up when they didn't have to.\n\n` +
          `PRIESST wrote Akonuche because he wanted that person to have a song.\n\n` +
          `Who's that person for you? You don't have to reply — just hold it.`,
      },
      {
        step:       3,
        type:       "cta",
        delayHours: 72,
        message:
          `Play Akonuche for them.\n\n` +
          `Not as a text. Not as a post. Just put it on and let them hear it.\n\n` +
          `${streamLine}\n\n` +
          `PRIESST thanks you for being here.`,
      },
    ],
  },

  {
    keyword: "FAMILY",
    song:    "FAMILY",
    angle:   "family",
    steps: [
      {
        step:       1,
        type:       "welcome",
        delayHours: 0,
        message:
          `FAMILY.\n\n` +
          `The ones who stayed when things got heavy.\n\n` +
          `PRIESST knows what that loyalty feels like — and what it costs when it's absent. ` +
          `This track is built on both.\n\n` +
          `${streamLine}`,
      },
      {
        step:       2,
        type:       "story",
        delayHours: 24,
        message:
          `Growing up, PRIESST learned that family isn't always blood.\n\n` +
          `Sometimes it's the person who picked up at 3am. ` +
          `Sometimes it's a whole neighbourhood.\n\n` +
          `Who does FAMILY make you think of?`,
      },
      {
        step:       3,
        type:       "cta",
        delayHours: 72,
        message:
          `Loyalty deserves a soundtrack.\n\n` +
          `Add FAMILY to your playlist:\n${streamLine}\n\n` +
          `More PRIESST coming soon. You're in the right circle.`,
      },
    ],
  },
];

// ── Public helpers ────────────────────────────────────────────────────────────

export function getSequenceByKeyword(keyword: string): NurtureSequence | null {
  const upper = keyword.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return NURTURE_SEQUENCES.find((s) => s.keyword.replace(/[^A-Z0-9]/g, "") === upper) ?? null;
}

export function getAllSequences(): NurtureSequence[] {
  return NURTURE_SEQUENCES;
}
