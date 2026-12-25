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
  /** Null when they can make videos. Otherwise they are banned, or the admin switched it off. */
  blocked: { code: "banned" | "paused"; message: string } | null;
  signupsOn: boolean;
  paymentsOn: boolean;
  plansOff: PlanName[];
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
  /** Their own daily limit, or null when they follow the plan. */
  dailySeconds: number | null;
  banned: boolean;
  banReason: string | null;
  guestBlocked: boolean;
  createdAt: string | null;
  videos: number;
  lastVideoAt: string | null;
}

export interface ServiceAdminJob {
  id: number;
  fileName: string | null;
  /** Null for a guest. */
  email: string | null;
  /** Guests only: the private key of their address (see clientKey), used to block them. */
  guestKey: string | null;
  banned: boolean;
  status: string;
  progress: number | null;
  factor: number;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}

/** The admin's switches and limits. */
export interface ServiceControls {
  videosOn: boolean;
  signupsOn: boolean;
  paymentsOn: boolean;
  message: string | null;
  plans: Record<PlanName, { enabled: boolean; limits: PlanLimits }>;
}

export interface ServiceMonitor {
  running: ServiceAdminJob[];
  /** Who used the most in the last 24 hours. */
  top: {
    userId: number | null;
    email: string | null;
    guestKey: string | null;
    plan: PlanName;
    usedSeconds: number;
    limitSeconds: number;
    videos: number;
    banned: boolean;
  }[];
  disk: { freeBytes: number; totalBytes: number } | null;
  log: { id: number; text: string; createdAt: string }[];
}

export interface ServiceBlockedGuest {
  guestKey: string;
  reason: string | null;
  /** The banned account it was blocked with. */
  email: string | null;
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
  async adminMonitor() {
    const { data } = await jobServiceApi.get<ServiceMonitor>("/admin/monitor");
    return data;
  },
  async adminControls() {
    const { data } = await jobServiceApi.get<ServiceControls>("/admin/controls");
    return data;
  },
  async saveSwitches(body: Omit<ServiceControls, "plans">) {
    const { data } = await jobServiceApi.put<ServiceControls>("/admin/controls", body);
    return data;
  },
  async savePlan(plan: PlanName, body: PlanLimits & { enabled: boolean }) {
    const { data } = await jobServiceApi.put<ServiceControls>(`/admin/controls/plans/${plan}`, body);
    return data;
  },
  /** Encrypted: see services/admin/siteSettings.ts. */
  async storedSettings() {
    const { data } = await jobServiceApi.get<Record<string, string>>("/admin/settings");
    return data;
  },
  async saveStoredSettings(values: Record<string, string>, log: string) {
    await jobServiceApi.put("/admin/settings", { values, log });
  },
  async banUser(id: number, body: { reason: string | null; blockGuest: boolean }) {
    await jobServiceApi.put(`/admin/users/${id}/ban`, body);
  },
  async unbanUser(id: number) {
    await jobServiceApi.delete(`/admin/users/${id}/ban`);
  },
  async addProDays(id: number, days: number) {
    await jobServiceApi.post(`/admin/users/${id}/pro`, { days });
  },
  async endPro(id: number) {
    await jobServiceApi.delete(`/admin/users/${id}/pro`);
  },
  async setDailyLimit(id: number, dailySeconds: number | null) {
    await jobServiceApi.put(`/admin/users/${id}/daily-limit`, { dailySeconds });
  },
  async blockedGuests() {
    const { data } = await jobServiceApi.get<ServiceBlockedGuest[]>("/admin/guests/blocked");
    return data;
  },
  async blockGuest(key: string, body: { reason: string | null }) {
    await jobServiceApi.put(`/admin/guests/${key}/ban`, { ...body, blockGuest: false });
  },
  async unblockGuest(key: string) {
    await jobServiceApi.delete(`/admin/guests/${key}/ban`);
  },
  async adminCancelJob(id: number) {
    await jobServiceApi.post(`/admin/jobs/${id}/cancel`);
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
