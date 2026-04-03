import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

// Windows corporate CAs intercept HTTPS — disable verification in non-production
if (process.env.NODE_ENV !== "production") {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

type Env = {
  // Server
  port:        number;
  serverUrl:   string;
  nodeEnv:     string;
  frontendUrl: string;

  // Supabase
  supabaseUrl:            string;
  supabaseServiceRoleKey: string;

  // Anthropic (Claude)
  anthropicApiKey: string;
  anthropicModel:  string;

  // YouTube
  youtubeApiKey: string;

  // Telegram
  telegramPollingEnabled: boolean;
  telegramBotToken:       string;
  telegramBotUsername:    string;
  telegramAlertChatId:    string;

  // Apify
  apifyToken:            string;
  apifyYouTubeActorId:   string;

  // Redis
  redisUrl: string;

  // Optimization / Scheduler
  optimizationIntervalMs: number;
};

function getEnvVar(key: string, fallback?: string): string {
  const value = process.env[key] || fallback;
  if (!value) {
    throw new Error(`Missing required env variable: ${key}`);
  }
  return value;
}

export const env: Env = {
  // Server
  port:        Number(process.env.PORT || 5000),
  serverUrl:   process.env.SERVER_URL   || "http://localhost:5000",
  nodeEnv:     process.env.NODE_ENV     || "development",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5174",

  // Supabase
  supabaseUrl:            getEnvVar("SUPABASE_URL",              "https://dndfuyyoqojrecglvazs.supabase.co"),
  supabaseServiceRoleKey: getEnvVar("SUPABASE_SERVICE_ROLE_KEY", ""),

  // Anthropic
  anthropicApiKey: getEnvVar("ANTHROPIC_API_KEY", ""),
  anthropicModel:  process.env.ANTHROPIC_MODEL    || "claude-haiku-4-5-20251001",

  // YouTube
  youtubeApiKey: process.env.YOUTUBE_API_KEY || "",

  // Telegram
  telegramPollingEnabled: process.env.TELEGRAM_POLLING_ENABLED === "true",
  telegramBotToken:       process.env.TELEGRAM_BOT_TOKEN    || "",
  telegramBotUsername:    process.env.TELEGRAM_BOT_USERNAME || "PRIESST_BOT",
  telegramAlertChatId:    process.env.TELEGRAM_ALERT_CHAT_ID || "1981114247",

  // Apify
  apifyToken:          process.env.APIFY_API_TOKEN          || "",
  apifyYouTubeActorId: process.env.APIFY_YOUTUBE_ACTOR_ID  || "streamers/youtube-comments-scraper",

  // Redis
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",

  // Optimization cycle (default: 30 minutes in ms)
  optimizationIntervalMs: Number(process.env.OPTIMIZATION_INTERVAL_MS || 30 * 60 * 1000),
};
