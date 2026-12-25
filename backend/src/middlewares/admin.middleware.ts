import type { NextFunction, Request, Response } from "express";
import { adminEnabled } from "../services/admin/adminAccount.js";
import { isAdminToken } from "../utils/token.js";

/** Only a token from POST /api/admin/login gets through. A user's login token never does. */
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token || !adminEnabled() || !isAdminToken(token)) return res.status(401).json({ message: "Log in as the admin." });
  next();
};
