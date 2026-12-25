import type { Request, Response } from "express";
import { adminEnabled } from "../../services/admin/adminAccount.js";
import { checkAdminLogin, clearFailures, isLockedOut, recordFailure } from "../../services/admin/adminLogin.js";
import { clientKey } from "../../utils/clientKey.js";
import { signAdminToken } from "../../utils/token.js";

/** POST /api/admin/login { email, password }: the one login that opens /admin. */
export const adminLogin = (req: Request, res: Response<{ token: string } | { message: string }>) => {
  if (!adminEnabled()) {
    return res.status(503).json({ message: "Admin login is off. Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) on the server." });
  }
  const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown };
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Email and password are required" });
  }
  const client = clientKey(req);
  if (isLockedOut(client)) return res.status(429).json({ message: "Too many wrong passwords. Try again in 15 minutes." });
  if (!checkAdminLogin(email, password)) {
    recordFailure(client);
    return res.status(401).json({ message: "Wrong email or password" });
  }
  clearFailures(client);
  return res.status(200).json({ token: signAdminToken() });
};
