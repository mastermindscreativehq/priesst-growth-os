import { Router } from "express";
import {
  listJobs,
  createJob,
  pauseJob,
  runJobNow,
  runAllDueJobs,
} from "./channel-ingestion.controller";

const router = Router();

router.get("/channel-jobs",       listJobs);
router.post("/channel-jobs",      createJob);
router.patch("/channel-jobs/:id/pause", pauseJob);
router.post("/channel-jobs/run",  runJobNow);
router.post("/channel-jobs/run-due", runAllDueJobs);

export default router;
