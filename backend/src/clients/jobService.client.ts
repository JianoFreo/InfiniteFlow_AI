import axios from "axios";
import { ENV } from "../config/env.js";
import type { ServiceChunk, ServiceJob } from "../controllers/job/dto/shared.dto.js";

export interface ServiceUser {
  id: number;
  email: string;
  name: string | null;
  plan?: "free" | "pro";
}

export interface PlanLimits {
  dailySeconds: number;
  maxClipSeconds: number;
  maxFactor: number;
  maxActive: number;
}

export type PlanName = "guest" | "free" | "pro";

export interface ServiceUsage {
  plan: PlanName;
  limits: PlanLimits;
  usedSeconds: number;
  remainingSeconds: number;
  resetsAt: string | null;
  activeJobs: number;
  proUntil: string | null;
  plans: Record<PlanName, PlanLimits>;
}

export type PayMethod = "gcash" | "maya";

/** A GCash or Maya payment for Pro that the admin checks by hand. */
export interface ServiceProRequest {
  id: number;
  userId: number;
  email: string | null;
  method: PayMethod;
  reference: string;
  /** In centavos. */
  amount: number;
  days: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt: string | null;
}

/** The admin dashboard. Money is in centavos; the last day is today. */
export interface ServiceOverview {
  users: number;
  proUsers: number;
  processing: number;
  pendingPayments: number;
  days: { date: string; videos: number; failed: number; signups: number; revenue: number }[];
}

export interface ServiceAdminUser {
  id: number;
  email: string;
  name: string | null;
  plan: "free" | "pro";
  proUntil: string | null;
  createdAt: string | null;
  videos: number;
  lastVideoAt: string | null;
}

export interface ServiceAdminJob {
  id: number;
  fileName: string | null;
  /** Null for a guest. */
  email: string | null;
  status: string;
  progress: number | null;
  factor: number;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}

/** job-service (Spring Boot): owns job state. The BFF never touches its database directly. */
export const jobServiceApi = axios.create({ baseURL: ENV.JOB_SERVICE_URL, timeout: 15_000 });

export const jobService = {
  async createJob(body: {
    sourceMediaId: number;
    factor: number;
    mode: string;
    preprocess?: string;
    ownerId: string;
    clientKey?: string;
  }) {
    const { data } = await jobServiceApi.post<ServiceJob>("/jobs", body);
    return data;
  },
  async usage(owner: string, clientKey: string) {
    const { data } = await jobServiceApi.get<ServiceUsage>("/usage", { params: { owner, clientKey } });
    return data;
  },
  async createProRequest(body: Pick<ServiceProRequest, "userId" | "method" | "reference" | "amount" | "days">) {
    const { data } = await jobServiceApi.post<ServiceProRequest>("/billing/requests", body);
    return data;
  },
  async latestProRequest(userId: number) {
    const { data } = await jobServiceApi.get<ServiceProRequest | "">("/billing/requests/latest", { params: { userId } });
    return data || null; // 204 = never sent one
  },
  async listProRequests() {
    const { data } = await jobServiceApi.get<ServiceProRequest[]>("/billing/requests");
    return data;
  },
  async decideProRequest(id: number, decision: "approve" | "reject") {
    const { data } = await jobServiceApi.post<ServiceProRequest>(`/billing/requests/${id}/${decision}`);
    return data;
  },
  async adminOverview() {
    const { data } = await jobServiceApi.get<ServiceOverview>("/admin/overview");
    return data;
  },
  async adminUsers(search: string) {
    const { data } = await jobServiceApi.get<ServiceAdminUser[]>("/admin/users", { params: { search } });
    return data;
  },
  async adminJobs() {
    const { data } = await jobServiceApi.get<ServiceAdminJob[]>("/admin/jobs");
    return data;
  },
  async listJobs(owner: string, limit: number, activeOnly: boolean) {
    const { data } = await jobServiceApi.get<ServiceJob[]>("/jobs", { params: { owner, limit, activeOnly } });
    return data;
  },
  async getJob(jobId: number) {
    const { data } = await jobServiceApi.get<ServiceJob>(`/jobs/${jobId}`);
    return data;
  },
  async getChunks(jobId: number) {
    const { data } = await jobServiceApi.get<ServiceChunk[]>(`/jobs/${jobId}/chunks`);
    return data;
  },
  async cancelJob(jobId: number) {
    const { data } = await jobServiceApi.post<ServiceJob>(`/jobs/${jobId}/cancel`);
    return data;
  },
  async deleteJob(jobId: number) {
    await jobServiceApi.delete(`/jobs/${jobId}`);
  },
  async register(body: { email: string; password: string; name?: string }) {
    const { data } = await jobServiceApi.post<ServiceUser>("/auth/register", body);
    return data;
  },
  async login(body: { email: string; password: string }) {
    const { data } = await jobServiceApi.post<ServiceUser>("/auth/login", body);
    return data;
  },
  async getUser(id: number) {
    const { data } = await jobServiceApi.get<ServiceUser>(`/auth/users/${id}`);
    return data;
  },
  async claimJobs(from: string, to: string) {
    const { data } = await jobServiceApi.post<{ moved: number }>("/jobs/claim", { from, to });
    return data.moved;
  },
  async health() {
    const { data } = await jobServiceApi.get<{ status: string }>("/actuator/health", { timeout: 3_000 });
    return data.status;
  },
};
