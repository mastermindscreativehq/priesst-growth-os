import { Router } from "express";
import {
  listLeads,
  getLeadStats,
  patchLeadStatus,
  patchLeadAction,
  triggerScoringPipeline,
  triggerActionCycle,
  getUpgradedLeads,
  scoreProfile,
} from "./leads.controller";

const router = Router();

// List & stats
router.get("/leads",              listLeads);
router.get("/leads/summary",      getLeadStats);
router.get("/leads/upgraded",     getUpgradedLeads);

// Score a single fan profile
router.get("/leads/score/:fanProfileId", scoreProfile);

// Lifecycle mutations
router.patch("/leads/:id/status", patchLeadStatus);
router.patch("/leads/:id/action", patchLeadAction);

// Manual pipeline triggers (for testing / admin)
router.post("/leads/run-scoring",  triggerScoringPipeline);
router.post("/leads/run-triggers", triggerActionCycle);

export default router;
