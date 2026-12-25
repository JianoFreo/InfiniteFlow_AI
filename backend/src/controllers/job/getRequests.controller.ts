import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import { mediaService } from "../../clients/mediaService.client.js";
import type { Identity } from "../../middlewares/identity.middleware.js";
import { loadOwnedJob } from "../../utils/ownedJob.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";
import { outputFileName, toJobDetailView, toJobView } from "../../utils/toJobView.js";
import type * as dto from "./dto/get.dto.js";

export const getJobs = async (
  req: Request<unknown, unknown, unknown, dto.getJobs.query>,
  res: Response<dto.getJobs.response | dto.getJobs.error>,
) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50) || 50));
  const activeOnly = req.query.activeOnly === "true";
  try {
    const identity: Identity = res.locals.identity;
    const jobs = await jobService.listJobs(identity.owner, limit, activeOnly);
    return res.status(200).json({ message: "Jobs retrieved", jobs: jobs.map(toJobView) });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load jobs");
  }
};

/** One browser request, two job-service calls in parallel, one merged response: classic BFF aggregation. */
export const getJob = async (req: Request, res: Response<dto.getJob.response | dto.getJob.error>) => {
  const jobId: number = res.locals.jobId;
  try {
    const job = await loadOwnedJob(jobId, res);
    if (!job) return;
    const chunks = await jobService.getChunks(jobId);
    return res.status(200).json({ message: "Job retrieved", job: toJobDetailView(job, chunks) });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load job");
  }
};

const PASSTHROUGH_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"];

/** Sends a video file on, or the part of it the player asks for. */
const sendVideo = async (req: Request, res: Response<dto.downloadJob.error>, mediaId: number, disposition: string) => {
  const upstream = await mediaService.streamContent(mediaId, req.headers.range);
  if (upstream.status >= 400) {
    upstream.data.resume();
    return res.status(upstream.status === 416 ? 416 : 404).json({ message: "The video file is missing" });
  }

  res.status(upstream.status);
  for (const header of PASSTHROUGH_HEADERS) {
    const value = upstream.headers[header];
    if (value != null) res.setHeader(header, String(value));
  }
  res.setHeader("content-disposition", disposition);

  req.on("close", () => upstream.data.destroy()); // viewer closed the tab or seeked: stop reading the file
  upstream.data.pipe(res);
};

export const downloadJob = async (req: Request, res: Response<dto.downloadJob.error>) => {
  const jobId: number = res.locals.jobId;
  try {
    const job = await loadOwnedJob(jobId, res);
    if (!job) return;
    if (job.status !== "COMPLETED" || job.outputMediaId == null) {
      return res.status(409).json({ message: "The video is not ready yet" });
    }

    const disposition = req.query.attachment ? "attachment" : "inline";
    return await sendVideo(req, res, job.outputMediaId, `${disposition}; filename="${outputFileName(job).replace(/"/g, "")}"`);
  } catch (err) {
    return forwardServiceError(err, res, "Could not download video");
  }
};

/** The uploaded video, to compare with the result. */
export const getSourceVideo = async (req: Request, res: Response<dto.downloadJob.error>) => {
  try {
    const job = await loadOwnedJob(res.locals.jobId as number, res);
    if (!job) return;
    return await sendVideo(req, res, job.sourceMediaId, "inline");
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the original video");
  }
};
