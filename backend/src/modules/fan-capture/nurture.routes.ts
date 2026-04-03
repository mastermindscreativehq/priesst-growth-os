import { Router } from "express";
import {
  triggerNurtureHandler,
  getNurtureSequencesHandler,
  getNurtureLogsHandler,
} from "./nurture.controller";

const router = Router();

router.post("/nurture/trigger",  triggerNurtureHandler);
router.get("/nurture/sequences", getNurtureSequencesHandler);
router.get("/nurture/logs",      getNurtureLogsHandler);

export default router;
