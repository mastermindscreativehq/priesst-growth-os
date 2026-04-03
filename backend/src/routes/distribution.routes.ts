import { Router } from "express";
import { scheduleSinglePost, getDistributionQueue } from "../controllers/distribution.controller";

const router = Router();

router.post("/distribution/schedule", scheduleSinglePost);
router.get("/distribution",           getDistributionQueue);

export default router;
