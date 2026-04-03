import { Router } from "express";
import { getHotLeadsHandler } from "./hot-leads.controller";

const router = Router();

router.get("/hot-leads", getHotLeadsHandler);

export default router;
