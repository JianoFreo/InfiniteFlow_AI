import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import { mediaService } from "../../clients/mediaService.client.js";
import { getJobStreamStats } from "../../services/job-sse/index.js";
import { checkService } from "../../utils/checkService.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";

/** GET /api/admin/overview: the dashboard numbers and the last 30 days. */
export const getOverview = async (_req: Request, res: Response) => {
  try {
    return res.status(200).json(await jobService.adminOverview());
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the dashboard");
  }
};

/** GET /api/admin/users?search=: the newest accounts. */
export const getUsers = async (req: Request, res: Response) => {
  const search = typeof req.query.search === "string" ? req.query.search.slice(0, 100) : "";
  try {
    return res.status(200).json({ users: await jobService.adminUsers(search) });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the users");
  }
};

/** GET /api/admin/videos: the newest videos of everyone. */
export const getVideos = async (_req: Request, res: Response) => {
  try {
    return res.status(200).json({ videos: await jobService.adminJobs() });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the videos");
  }
};

/** GET /api/admin/controls: the switches and every plan's limits. */
export const getControls = async (_req: Request, res: Response) => {
  try {
    return res.status(200).json(await jobService.adminControls());
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the controls");
  }
};

/** GET /api/admin/guests/blocked: addresses that can't be used as a guest. */
export const getBlockedGuests = async (_req: Request, res: Response) => {
  try {
    return res.status(200).json({ guests: await jobService.blockedGuests() });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the blocked guests");
  }
};

/** GET /api/admin/monitor: what is happening now. Still answers when job-service is down: that is when it matters. */
export const getMonitor = async (_req: Request, res: Response) => {
  const [jobs, media, activity] = await Promise.all([
    checkService(jobService.health),
    checkService(mediaService.health),
    jobService.adminMonitor().catch((err: unknown) => {
      console.error("[bff] monitor:", err instanceof Error ? err.message : err);
      return null;
    }),
  ]);
  return res.status(200).json({
    services: { bff: "UP", jobService: jobs, mediaService: media },
    liveScreens: getJobStreamStats().connectedScreens,
    activity,
  });
};
