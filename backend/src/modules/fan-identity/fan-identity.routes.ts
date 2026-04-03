import { Router } from "express";
import {
  getFanProfilesHandler,
  getTopFansHandler,
  getFanSignalsHandler,
  backfillFanSignalsSongHandler,
} from "./fan-identity.controller";

const router = Router();

// Order matters: /fans/profiles/top must come before /fans/profiles
router.get("/fans/profiles/top", getTopFansHandler);
router.get("/fans/profiles",     getFanProfilesHandler);
router.get("/fans/signals",      getFanSignalsHandler);
router.post("/fans/backfill-song", backfillFanSignalsSongHandler);

export default router;
