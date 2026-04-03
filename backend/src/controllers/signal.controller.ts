import { Request, Response } from "express";
import { getRealSignals } from "../modules/signal-intelligence/signal.service";
import { processSignals } from "../modules/signal-intelligence/signal.processor";

export async function getSignalTrends(req: Request, res: Response): Promise<void> {
  const raw       = await getRealSignals();
  const processed = processSignals(raw);

  res.json({
    success: true,
    count:   processed.length,
    data:    processed,
  });
}
