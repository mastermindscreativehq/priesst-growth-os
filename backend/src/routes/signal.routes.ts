import { Router } from "express";
import { getSignalTrends } from "../controllers/signal.controller";

const router = Router();

router.get("/signals", getSignalTrends);

export default router;
