import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import type { PlanLimits } from "../../clients/jobService.client.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";

/** Lowest and highest value of every limit. job-service checks the same ones. */
const LIMITS: Record<keyof PlanLimits, [label: string, min: number, max: number]> = {
  dailySeconds: ["Seconds a day", 0, 86_400],
  maxClipSeconds: ["Longest clip", 1, 3_600],
  maxFactor: ["Highest factor", 2, 8],
  maxActive: ["Videos at once", 1, 20],
};

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

const bodyOf = (req: Request) => (req.body ?? {}) as Record<string, unknown>;

/** Sends one change to job-service and answers { ok: true }. */
const act = async (res: Response, change: Promise<unknown>, fallback: string) => {
  try {
    await change;
    return res.status(200).json({ ok: true });
  } catch (err) {
    return forwardServiceError(err, res, fallback);
  }
};

const idOf = (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (Number.isInteger(id) && id > 0 && id <= 2_147_483_647) return id;
  res.status(400).json({ message: "Invalid id" });
  return null;
};

const guestKeyOf = (req: Request, res: Response) => {
  const key = String(req.params.key);
  if (/^[a-f0-9]{32}$/.test(key)) return key;
  res.status(400).json({ message: "Invalid guest" });
  return null;
};

/** PUT /api/admin/controls { videosOn, signupsOn, paymentsOn, message } */
export const saveSwitches = async (req: Request, res: Response) => {
  const { videosOn, signupsOn, paymentsOn, message } = bodyOf(req);
  if (typeof videosOn !== "boolean" || typeof signupsOn !== "boolean" || typeof paymentsOn !== "boolean") {
    return res.status(400).json({ message: "Every switch must be on or off" });
  }
  try {
    return res.status(200).json(await jobService.saveSwitches({ videosOn, signupsOn, paymentsOn, message: text(message, 300) }));
  } catch (err) {
    return forwardServiceError(err, res, "Could not save the switches");
  }
};

/** PUT /api/admin/controls/plans/:plan { enabled, dailySeconds, maxClipSeconds, maxFactor, maxActive } */
export const savePlan = async (req: Request, res: Response) => {
  const plan = req.params.plan;
  if (plan !== "guest" && plan !== "free" && plan !== "pro") return res.status(400).json({ message: "Invalid plan" });
  const body = bodyOf(req);
  if (typeof body.enabled !== "boolean") return res.status(400).json({ message: "The plan must be on or off" });
  const limits = {} as PlanLimits;
  for (const key of Object.keys(LIMITS) as (keyof PlanLimits)[]) {
    const [label, min, max] = LIMITS[key];
    const value = body[key];
    if (!isWhole(value, min, max)) return res.status(400).json({ message: `${label} must be a whole number from ${min} to ${max}` });
    limits[key] = value;
  }
  try {
    return res.status(200).json(await jobService.savePlan(plan, { enabled: body.enabled, ...limits }));
  } catch (err) {
    return forwardServiceError(err, res, "Could not save the limits");
  }
};

/** PUT /api/admin/users/:id/ban { reason, blockGuest } */
export const banUser = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  const { reason, blockGuest } = bodyOf(req);
  return act(res, jobService.banUser(id, { reason: text(reason, 200), blockGuest: blockGuest === true }), "Could not ban this account");
};

/** DELETE /api/admin/users/:id/ban */
export const unbanUser = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  return act(res, jobService.unbanUser(id), "Could not unban this account");
};

/** POST /api/admin/users/:id/pro { days } */
export const addProDays = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  const { days } = bodyOf(req);
  if (!isWhole(days, 1, 366)) return res.status(400).json({ message: "Days must be a whole number from 1 to 366" });
  return act(res, jobService.addProDays(id, days), "Could not add Pro days");
};

/** DELETE /api/admin/users/:id/pro */
export const endPro = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  return act(res, jobService.endPro(id), "Could not end Pro");
};

/** PUT /api/admin/users/:id/daily-limit { dailySeconds }, null = follow the plan again */
export const setDailyLimit = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  const { dailySeconds } = bodyOf(req);
  if (dailySeconds !== null && !isWhole(dailySeconds, 0, 86_400)) {
    return res.status(400).json({ message: "Seconds a day must be a whole number from 0 to 86400" });
  }
  return act(res, jobService.setDailyLimit(id, dailySeconds), "Could not change the daily limit");
};

/** PUT /api/admin/guests/:key/ban { reason } */
export const blockGuest = async (req: Request, res: Response) => {
  const key = guestKeyOf(req, res);
  if (key == null) return;
  return act(res, jobService.blockGuest(key, { reason: text(bodyOf(req).reason, 200) }), "Could not block this guest");
};

/** DELETE /api/admin/guests/:key/ban */
export const unblockGuest = async (req: Request, res: Response) => {
  const key = guestKeyOf(req, res);
  if (key == null) return;
  return act(res, jobService.unblockGuest(key), "Could not unblock this guest");
};

/** POST /api/admin/videos/:id/cancel */
export const cancelVideo = async (req: Request, res: Response) => {
  const id = idOf(req, res);
  if (id == null) return;
  return act(res, jobService.adminCancelJob(id), "Could not cancel this video");
};
