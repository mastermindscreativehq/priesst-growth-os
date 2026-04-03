import { Request, Response } from "express";
import { artistProfile } from "../config/artist.profile";

export function getProfile(req: Request, res: Response): void {
  res.json({ success: true, data: artistProfile });
}
