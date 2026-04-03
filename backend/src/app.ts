import express, { Request, Response } from "express";
import cors from "cors";
import { env } from "./config/env";

const app = express();

app.use(cors({ origin: env.frontendUrl }));
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Welcome to PRIESST Growth OS API" });
});

console.log("[Boot] app created — mounting routes");

// ── Route mounting — each block isolated so a crash names the guilty module ──

try {
  const { default: healthRoutes } = require("./routes/health.routes");
  app.use("/api", healthRoutes);
  console.log("[Boot] routes mounted: health");
} catch (err) { console.error("[Boot] CRASH mounting health.routes:", err); }

try {
  const { default: signalRoutes } = require("./routes/signal.routes");
  app.use("/api", signalRoutes);
  console.log("[Boot] routes mounted: signal");
} catch (err) { console.error("[Boot] CRASH mounting signal.routes:", err); }

try {
  const { default: profileRoutes } = require("./routes/profile.routes");
  app.use("/api", profileRoutes);
  console.log("[Boot] routes mounted: profile");
} catch (err) { console.error("[Boot] CRASH mounting profile.routes:", err); }

try {
  const { default: contentRoutes } = require("./routes/content.routes");
  app.use("/api", contentRoutes);
  console.log("[Boot] routes mounted: content");
} catch (err) { console.error("[Boot] CRASH mounting content.routes:", err); }

try {
  const { default: performanceRoutes } = require("./routes/performance.routes");
  app.use("/api", performanceRoutes);
  console.log("[Boot] routes mounted: performance");
} catch (err) { console.error("[Boot] CRASH mounting performance.routes:", err); }

try {
  const { default: distributionRoutes } = require("./routes/distribution.routes");
  app.use("/api", distributionRoutes);
  console.log("[Boot] routes mounted: distribution");
} catch (err) { console.error("[Boot] CRASH mounting distribution.routes:", err); }

try {
  const { default: fanRoutes } = require("./modules/fan-capture/fan.routes");
  app.use("/api", fanRoutes);
  console.log("[Boot] routes mounted: fan-capture/fan");
} catch (err) { console.error("[Boot] CRASH mounting fan.routes:", err); }

try {
  const { default: nurtureRoutes } = require("./modules/fan-capture/nurture.routes");
  app.use("/api", nurtureRoutes);
  console.log("[Boot] routes mounted: fan-capture/nurture");
} catch (err) { console.error("[Boot] CRASH mounting nurture.routes:", err); }

try {
  const { conversionApiRouter, redirectRouter } = require("./modules/conversion/conversion.routes");
  app.use("/api", conversionApiRouter);
  app.use("/r",   redirectRouter);
  console.log("[Boot] routes mounted: conversion");
} catch (err) { console.error("[Boot] CRASH mounting conversion.routes:", err); }

try {
  const { default: intelligenceRoutes } = require("./modules/intelligence/intelligence.routes");
  app.use("/api", intelligenceRoutes);
  console.log("[Boot] routes mounted: intelligence");
} catch (err) { console.error("[Boot] CRASH mounting intelligence.routes:", err); }

try {
  const { default: optimizationRoutes } = require("./modules/optimization/optimization.routes");
  app.use("/api", optimizationRoutes);
  console.log("[Boot] routes mounted: optimization");
} catch (err) { console.error("[Boot] CRASH mounting optimization.routes:", err); }

try {
  const { default: commentRoutes } = require("./modules/comment-intelligence/comments.routes");
  app.use("/api", commentRoutes);
  console.log("[Boot] routes mounted: comment-intelligence");
} catch (err) { console.error("[Boot] CRASH mounting comments.routes:", err); }

try {
  const { default: fanIdentityRoutes } = require("./modules/fan-identity/fan-identity.routes");
  app.use("/api", fanIdentityRoutes);
  console.log("[Boot] routes mounted: fan-identity");
} catch (err) { console.error("[Boot] CRASH mounting fan-identity.routes:", err); }

try {
  const { default: hotLeadsRoutes } = require("./modules/fan-identity/hot-leads.routes");
  app.use("/api", hotLeadsRoutes);
  console.log("[Boot] routes mounted: hot-leads");
} catch (err) { console.error("[Boot] CRASH mounting hot-leads.routes:", err); }

try {
  const { default: leadCaptureRoutes } = require("./modules/fan-identity/lead-capture.routes");
  app.use("/api", leadCaptureRoutes);
  console.log("[Boot] routes mounted: lead-capture");
} catch (err) { console.error("[Boot] CRASH mounting lead-capture.routes:", err); }

try {
  const { default: leadsRoutes } = require("./modules/leads/leads.routes");
  app.use("/api", leadsRoutes);
  console.log("[Boot] routes mounted: leads");
} catch (err) { console.error("[Boot] CRASH mounting leads.routes:", err); }

try {
  const { default: outreachRoutes } = require("./modules/outreach/outreach.routes");
  app.use("/api", outreachRoutes);
  console.log("[Boot] routes mounted: outreach");
} catch (err) { console.error("[Boot] CRASH mounting outreach.routes:", err); }

try {
  const { default: channelRoutes } = require("./modules/channel-ingestion/channel-ingestion.routes");
  app.use("/api", channelRoutes);
  console.log("[Boot] routes mounted: channel-ingestion");
} catch (err) { console.error("[Boot] CRASH mounting channel-ingestion.routes:", err); }

console.log("[Boot] routes mounted — all attempted");

export default app;
