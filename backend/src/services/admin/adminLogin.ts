import { createHash, timingSafeEqual } from "node:crypto";
import { ENV } from "../../config/env.js";

const MIN_PASSWORD = 12;

/** The admin login works only when both settings are there and the password is not a short one. */
export const adminEnabled = () => Boolean(ENV.ADMIN_EMAIL) && ENV.ADMIN_PASSWORD.length >= MIN_PASSWORD;

const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export const checkAdminLogin = (email: string, password: string) => {
  const emailOk = same(email.trim().toLowerCase(), ENV.ADMIN_EMAIL ?? "");
  const passwordOk = same(password, ENV.ADMIN_PASSWORD);
  return adminEnabled() && emailOk && passwordOk;
};

// Wrong passwords per network address. In memory: there is one BFF, and a restart clearing it is fine.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;
const failures = new Map<string, { count: number; until: number }>();

export const isLockedOut = (client: string, now = Date.now()) => {
  const entry = failures.get(client);
  return entry != null && entry.until > now && entry.count >= MAX_FAILURES;
};

export const recordFailure = (client: string, now = Date.now()) => {
  for (const [key, entry] of failures) if (entry.until <= now) failures.delete(key);
  const entry = failures.get(client);
  if (entry) entry.count += 1;
  else failures.set(client, { count: 1, until: now + WINDOW_MS });
};

export const clearFailures = (client: string) => failures.delete(client);
