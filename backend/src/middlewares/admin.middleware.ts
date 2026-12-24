import type { NextFunction, Request, Response } from "express";
import { ENV } from "../config/env.js";
import type { Identity } from "./identity.middleware.js";

/** Runs after identify. The email comes from the signed login token, so a browser can't make it up. */
export const requireAdmin = (_req: Request, res: Response, next: NextFunction) => {
  const identity: Identity = res.locals.identity;
  if (!identity.user) return res.status(401).json({ message: "Log in with the admin account." });
  if (!ENV.ADMIN_EMAIL || identity.user.email.toLowerCase() !== ENV.ADMIN_EMAIL) {
    return res.status(403).json({ message: "This page is only for the admin." });
  }
  next();
};
