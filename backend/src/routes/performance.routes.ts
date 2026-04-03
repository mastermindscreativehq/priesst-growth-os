import { Router } from "express";
import { getPerformance } from "../controllers/performance.controller";

const router = Router();

router.get("/performance", getPerformance);

export default router;
