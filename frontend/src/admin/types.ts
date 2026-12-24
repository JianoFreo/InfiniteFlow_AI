import type { JobStatus } from "../interface/Job";

export interface Day {
  date: string;
  videos: number;
  failed: number;
  signups: number;
  /** In centavos. */
  revenue: number;
}

export interface Overview {
  users: number;
  proUsers: number;
  processing: number;
  pendingPayments: number;
  /** The last 30 days, today last. */
  days: Day[];
}

export interface AdminUser {
  id: number;
  email: string;
  name: string | null;
  plan: "free" | "pro";
  proUntil: string | null;
  createdAt: string | null;
  videos: number;
  lastVideoAt: string | null;
}

export interface AdminVideo {
  id: number;
  fileName: string | null;
  /** Null for a guest. */
  email: string | null;
  status: JobStatus;
  progress: number | null;
  factor: number;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}
