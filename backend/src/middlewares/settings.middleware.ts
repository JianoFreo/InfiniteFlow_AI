import type { NextFunction, Request, Response } from "express";
import { loadSettings } from "../services/admin/siteSettings.js";

/** Usually loaded long before the first request. The site works without them, on the values from infra/.env. */
export const withSettings = async (_req: Request, _res: Response, next: NextFunction) => {
  await loadSettings().catch(() => undefined);
  next();
};

/** /admin must know them: until they are read, an old password from infra/.env could still open it. */
export const requireSettings = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await loadSettings();
  } catch (err) {
    console.error("[bff] could not read the admin settings:", err instanceof Error ? err.message : err);
    return res.status(503).json({ message: "The server is still starting. Try again in a moment." });
  }
  next();
};
