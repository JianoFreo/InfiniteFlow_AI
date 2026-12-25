import { Readable } from "node:stream";
import request from "supertest";
import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The microservices are mocked: these tests check the BFF's own job (validation, aggregation, error mapping).
vi.mock("../../clients/jobService.client.js", () => ({
  jobService: {
    createJob: vi.fn(),
    listJobs: vi.fn(),
    getJob: vi.fn(),
    getChunks: vi.fn(),
    cancelJob: vi.fn(),
    deleteJob: vi.fn(),
    usage: vi.fn(),
    health: vi.fn(),
  },
}));
vi.mock("../../clients/mediaService.client.js", () => ({
  mediaService: { uploadStream: vi.fn(), streamContent: vi.fn(), deleteMedia: vi.fn(), health: vi.fn() },
}));

const { jobService } = await import("../../clients/jobService.client.js");
const { mediaService } = await import("../../clients/mediaService.client.js");
const { createApp } = await import("../../app.js");
const { serviceJob, serviceUsage } = await import("../helper/fixtures.js");

const app = createApp();
const GUEST = "test-guest-id-0001";
const agent = request.agent(app).set("X-Guest-Id", GUEST);

const serviceError = (status: number, message: string) =>
  new AxiosError(message, "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { message },
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ plan: "pro" }));
});

describe("plan limits on upload", () => {
  it("refuses a factor above the guest plan before uploading anything", async () => {
    vi.mocked(jobService.usage).mockResolvedValue(serviceUsage());
    const res = await agent.post("/api/jobs?factor=8").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: "plan_limit" });
    expect(res.body.message).toMatch(/Sign up/);
    expect(mediaService.uploadStream).not.toHaveBeenCalled();
  });

  it("refuses when today's allowance is used up", async () => {
    vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ usedSeconds: 30, remainingSeconds: 0 }));
    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("quota_exceeded");
    expect(mediaService.uploadStream).not.toHaveBeenCalled();
  });

  it.each(["banned", "paused"] as const)("refuses a %s caller before the upload", async (code) => {
    vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ blocked: { code, message: "Back at 8 PM" } }));
    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code, message: "Back at 8 PM" });
    expect(mediaService.uploadStream).not.toHaveBeenCalled();
  });

  it("doesn't offer a plan that is switched off", async () => {
    vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ remainingSeconds: 0, signupsOn: false }));
    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.body.message).toBe("You've used today's allowance.");
  });

  it("sends the same private client key for usage and job creation", async () => {
    vi.mocked(mediaService.uploadStream).mockResolvedValue({ id: 3 } as never);
    vi.mocked(jobService.createJob).mockResolvedValue(serviceJob({ status: "QUEUED", progress: 0 }));
    await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");

    const key = vi.mocked(jobService.usage).mock.calls[0]![1];
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(vi.mocked(jobService.createJob).mock.calls[0]![0].clientKey).toBe(key);
  });

  it("passes job-service's quota code through", async () => {
    vi.mocked(mediaService.uploadStream).mockResolvedValue({ id: 3 } as never);
    const err = serviceError(429, "You have 5 s left today");
    (err.response!.data as Record<string, string>).code = "quota_exceeded";
    vi.mocked(jobService.createJob).mockRejectedValue(err);
    vi.mocked(mediaService.deleteMedia).mockResolvedValue();
    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ message: "You have 5 s left today", code: "quota_exceeded" });
    expect(mediaService.deleteMedia).toHaveBeenCalledWith(3);
  });
});

describe("POST /api/jobs", () => {
  it("rejects a bad factor before streaming anything", async () => {
    const res = await agent.post("/api/jobs?factor=12").attach("file", Buffer.from("x"), "a.mp4");
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/factor/);
    expect(mediaService.uploadStream).not.toHaveBeenCalled();
  });

  it("uploads to media-service, then creates the job in job-service", async () => {
    vi.mocked(mediaService.uploadStream).mockResolvedValue({ id: 3 } as never);
    vi.mocked(jobService.createJob).mockResolvedValue(serviceJob({ status: "QUEUED", progress: 0 }));

    const res = await agent.post("/api/jobs?factor=4&mode=flow").attach("file", Buffer.from("x"), "a.mp4");

    expect(res.status).toBe(201);
    expect(res.body.job).toMatchObject({ id: 7, status: "queued", factor: 4 });
    expect(jobService.createJob).toHaveBeenCalledWith(
      expect.objectContaining({ sourceMediaId: 3, factor: 4, mode: "flow", preprocess: undefined, ownerId: `g:${GUEST}` }),
    );
  });

  it("deletes the uploaded file when job creation fails", async () => {
    vi.mocked(mediaService.uploadStream).mockResolvedValue({ id: 3 } as never);
    vi.mocked(mediaService.deleteMedia).mockResolvedValue();
    vi.mocked(jobService.createJob).mockRejectedValue(serviceError(500, "boom"));

    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.mp4");

    expect(res.status).toBe(502);
    expect(mediaService.deleteMedia).toHaveBeenCalledWith(3);
  });

  it("passes media-service's 4xx message through", async () => {
    vi.mocked(mediaService.uploadStream).mockRejectedValue(serviceError(422, "This file is not a readable video"));
    const res = await agent.post("/api/jobs?factor=2").attach("file", Buffer.from("x"), "a.txt");
    expect(res.status).toBe(422);
    expect(res.body.message).toBe("This file is not a readable video");
  });
});

describe("GET /api/jobs/:job_id", () => {
  it("merges the job and its chunks into one response", async () => {
    vi.mocked(jobService.getJob).mockResolvedValue(serviceJob());
    vi.mocked(jobService.getChunks).mockResolvedValue([
      { index: 0, startFrame: 0, frameCount: 60, framesDone: 30, status: "PROCESSING", worker: "e1", startedAt: null, finishedAt: null },
    ]);
    const res = await agent.get("/api/jobs/7");
    expect(res.status).toBe(200);
    expect(res.body.job.chunkList).toHaveLength(1);
    expect(res.body.job.chunkList[0]).toMatchObject({ status: "processing", framesDone: 30 });
  });

  it("validates the id", async () => {
    expect((await agent.get("/api/jobs/abc")).status).toBe(400);
  });

  it("maps a 404 from job-service to 404", async () => {
    vi.mocked(jobService.getJob).mockRejectedValue(serviceError(404, "Job 99 not found"));
    vi.mocked(jobService.getChunks).mockRejectedValue(serviceError(404, "Job 99 not found"));
    const res = await agent.get("/api/jobs/99");
    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Job 99 not found");
  });
});

describe("other routes", () => {
  it("refuses to download an unfinished job", async () => {
    vi.mocked(jobService.getJob).mockResolvedValue(serviceJob());
    expect((await agent.get("/api/jobs/7/download")).status).toBe(409);
  });

  it("streams the original to its owner only, with seeking", async () => {
    vi.mocked(jobService.getJob).mockResolvedValue(serviceJob({ status: "COMPLETED", outputMediaId: 9 }));
    vi.mocked(mediaService.streamContent).mockResolvedValue({
      status: 206,
      headers: { "content-type": "video/mp4", "content-range": "bytes 0-2/10" },
      data: Readable.from([Buffer.from("abc")]),
    } as never);
    const res = await agent.get("/api/jobs/7/source").set("Range", "bytes=0-2");
    expect(res.status).toBe(206);
    expect(res.headers["content-range"]).toBe("bytes 0-2/10");
    expect(mediaService.streamContent).toHaveBeenCalledWith(3, "bytes=0-2");

    vi.mocked(mediaService.streamContent).mockClear();
    const other = await request(app).get("/api/jobs/7/source").set("X-Guest-Id", "another-guest-id-0002");
    expect(other.status).toBeGreaterThanOrEqual(403);
    expect(mediaService.streamContent).not.toHaveBeenCalled();
  });

  it("cancels", async () => {
    vi.mocked(jobService.cancelJob).mockResolvedValue(serviceJob({ status: "CANCELLED" }));
    const res = await agent.patch("/api/jobs/7/cancel");
    expect(res.body.job.status).toBe("cancelled");
  });

  it("answers unknown API routes with JSON 404", async () => {
    const res = await agent.get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/No route/);
  });
});

describe("identity and ownership", () => {
  it("rejects a request that has neither a login nor a guest id", async () => {
    const res = await request(app).get("/api/jobs");
    expect(res.status).toBe(401);
  });

  it("lists only the caller's jobs", async () => {
    vi.mocked(jobService.listJobs).mockResolvedValue([]);
    await agent.get("/api/jobs");
    expect(jobService.listJobs).toHaveBeenCalledWith(`g:${GUEST}`, 50, false);
  });

  it("answers 404 for a job that belongs to someone else", async () => {
    vi.mocked(jobService.getJob).mockResolvedValue(serviceJob({ ownerId: "g:somebody-else-0000000" }));
    expect((await agent.get("/api/jobs/7")).status).toBe(404);
    expect((await agent.patch("/api/jobs/7/cancel")).status).toBe(404);
    expect((await agent.delete("/api/jobs/7")).status).toBe(404);
    expect(jobService.cancelJob).not.toHaveBeenCalled();
    expect(jobService.deleteJob).not.toHaveBeenCalled();
  });

  it("treats a valid token as the account and ignores a forged one", async () => {
    const { signToken } = await import("../../utils/token.js");
    const token = signToken({ id: 5, email: "a@b.co", name: null });
    vi.mocked(jobService.listJobs).mockResolvedValue([]);

    await request(app).get("/api/jobs").set("Authorization", `Bearer ${token}`);
    expect(jobService.listJobs).toHaveBeenCalledWith("u:5", 50, false);

    const forged = await request(app).get("/api/jobs").set("Authorization", `Bearer ${token.slice(0, -2)}xx`);
    expect(forged.status).toBe(401);
  });
});
