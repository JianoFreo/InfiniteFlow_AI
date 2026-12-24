import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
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
