import { Router } from "express";
import { getContentRecommendations } from "../controllers/content.controller";

const router = Router();

router.get("/content/recommendations", getContentRecommendations);

export default router;
