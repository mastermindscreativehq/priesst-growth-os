import { Request, Response } from "express";

export const getHealth = (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "PRIESST Growth OS backend is running",
    timestamp: new Date().toISOString(),
  });
};