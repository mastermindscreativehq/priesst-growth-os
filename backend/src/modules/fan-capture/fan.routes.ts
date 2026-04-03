import { Router } from "express";
import {
  captureFanHandler,
  listFansHandler,
  getFanSummaryHandler,
  getTelegramLinkHandler,
} from "./fan.controller";

const router = Router();

// Note: order matters — /fans/summary and /fans/telegram-link must come
// before /fans to avoid Express matching the path segment as a fan ID.
router.get("/fans/summary",       getFanSummaryHandler);
router.get("/fans/telegram-link", getTelegramLinkHandler);
router.post("/fans/capture",      captureFanHandler);
router.get("/fans",               listFansHandler);

export default router;
