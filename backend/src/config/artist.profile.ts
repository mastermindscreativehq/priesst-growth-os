// ── Interfaces ────────────────────────────────────────────────────────────────

export interface MusicLinks {
  spotify?:    string;
  appleMusic?: string;
  audiomack?:  string;
  soundcloud?: string;
  youtube?:    string;
}

export interface SocialLinks {
  tiktok?:    string;
  instagram?: string;
  twitter?:   string;
  youtube?:   string;
}

export interface SongEntry {
  title:  string;
  themes: string[];  // emotional themes this song covers
  push:   boolean;   // whether to actively push right now
}

export interface ActiveProject {
  title:    string;
  type:     "ep" | "album" | "single" | "mixtape";
  priority: "primary" | "secondary";
}

export interface ArtistProfile {
  name:                string;
  genre:               string[];
  subStyle:            string;
  mood:                string[];
  audienceType:        string;
  contentStyle:        string;
  targetPlatforms:     string[];
  positioning:         string;
  bio:                 string;
  activeProjects:      ActiveProject[];
  songCatalog:         SongEntry[];
  contentAngles:       string[];
  irrelevantCategories: string[];  // trend categories to deprioritise
  musicLinks:          MusicLinks;
  socialLinks:         SocialLinks;
}

// ── Profile ───────────────────────────────────────────────────────────────────
/**
 * Edit this file to personalise signal processing and content generation.
 * No database or restart needed — changes apply on next server reload.
 */
export const artistProfile: ArtistProfile = {
  name: "PRIESST",

  genre:    ["afro-pop", "afro-rap", "afrosounds"],
  subStyle: "Street-spiritual Afropop with emotional depth",

  mood: ["emotional", "raw", "reflective", "gritty", "spiritual"],

  audienceType:
    "Nigerian youth (18–28) in Lagos and Abuja — street-aware, faith-aware, family-driven. " +
    "They live in the tension between hustle and hope, between the streets and the spirit.",

  contentStyle:
    "Story-driven — raw personal narratives, street wisdom, spiritual reflection. " +
    "Never generic. Always grounded in a real moment or real feeling.",

  targetPlatforms: ["tiktok", "instagram", "twitter"],

  positioning:
    "Story-driven artist building a loyal core fanbase — not chasing trends, building a movement. " +
    "PRIESST speaks FROM the street, not ABOUT the street.",

  bio:
    "PRIESST is a Nigerian street-spiritual artist from Lagos crafting Afropop and Afro-rap at the " +
    "intersection of raw street life and deep emotional storytelling. His music speaks to the hustle, " +
    "the faith, and the family that grounds Nigerian youth. Known for cinematic visuals and unflinching honesty.",

  // ── Active pushes (content engine will prioritise these) ──────────────────
  activeProjects: [
    { title: "KURIMA",   type: "ep",     priority: "primary"   },
    { title: "11:11",    type: "single", priority: "secondary" },
    { title: "Akonuche", type: "single", priority: "secondary" },
  ],

  // ── Song catalog with themes (used to match signal → song) ───────────────
  songCatalog: [
    {
      title:  "KURIMA",
      themes: ["hustle", "grind", "growth", "street", "come up", "survival", "ambition"],
      push:   true,
    },
    {
      title:  "11:11",
      themes: ["faith", "prayer", "hope", "spiritual", "trust", "God", "believe", "wish"],
      push:   true,
    },
    {
      title:  "Akonuche",
      themes: ["family", "love", "home", "gratitude", "mother", "loyalty", "roots"],
      push:   true,
    },
    {
      title:  "FAMILY",
      themes: ["family", "loyalty", "love", "unity", "protect"],
      push:   false,
    },
  ],

  // ── Emotional angles PRIESST can authentically own ───────────────────────
  contentAngles: ["pain", "struggle", "faith", "gratitude", "family", "street"],

  // ── Trend categories that don't fit — deprioritise in scoring ────────────
  irrelevantCategories: [
    "party",
    "club",
    "nightclub",
    "twerk",
    "dance tutorial",
    "comedy skit",
    "prank",
    "makeup tutorial",
    "skincare routine",
    "unboxing",
    "product review",
    "celebrity gossip",
  ],

  // ── Links ─────────────────────────────────────────────────────────────────
  musicLinks: {
    spotify:    "https://open.spotify.com/artist/4Z3LLYwCpB9OKKaSttnapP",
    appleMusic: "https://music.apple.com/ng/artist/priesst/1594946332",
    audiomack:  "https://audiomack.com/iampriesst",
    soundcloud: "",
    youtube:    "",
  },

  socialLinks: {
    tiktok:    "",
    instagram: "",
    twitter:   "",
    youtube:   "",
  },
};
