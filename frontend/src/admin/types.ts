import type { JobStatus } from "../interface/Job";
import type { PlanLimits, PlanName } from "../interface/Usage";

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
  /** Their own daily limit, or null when they follow the plan. */
  dailySeconds: number | null;
  banned: boolean;
  banReason: string | null;
  /** The addresses they used are blocked for guests too. */
  guestBlocked: boolean;
  createdAt: string | null;
  videos: number;
  lastVideoAt: string | null;
}

export interface AdminVideo {
  id: number;
  fileName: string | null;
  /** Null for a guest. */
  email: string | null;
  /** Guests only: names their internet address without showing it. */
  guestKey: string | null;
  banned: boolean;
  status: JobStatus;
  progress: number | null;
  factor: number;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface PlanRule {
  enabled: boolean;
  limits: PlanLimits;
}

export interface Switches {
  videosOn: boolean;
  signupsOn: boolean;
  paymentsOn: boolean;
  /** What people read when something is off. Null = the standard text. */
  message: string | null;
}

export interface Controls extends Switches {
  plans: Record<PlanName, PlanRule>;
}

export interface TopUser {
  userId: number | null;
  email: string | null;
  guestKey: string | null;
  plan: PlanName;
  usedSeconds: number;
  limitSeconds: number;
  videos: number;
  banned: boolean;
}

export interface MonitorData {
  services: Record<"bff" | "jobService" | "mediaService", "UP" | "DOWN">;
  liveScreens: number;
  /** Null when job-service doesn't answer. */
  activity: {
    running: AdminVideo[];
    top: TopUser[];
    disk: { freeBytes: number; totalBytes: number } | null;
    log: { id: number; text: string; createdAt: string }[];
  } | null;
}

export interface BlockedGuest {
  guestKey: string;
  reason: string | null;
  /** The banned account it was blocked with. */
  email: string | null;
  createdAt: string;
}

export interface AdminSettings {
  email: string;
  /** In pesos. */
  proPrice: number;
  emailFrom: string;
  emailFromName: string;
  telegramChatId: string;
  brevoKeySet: boolean;
  telegramTokenSet: boolean;
  /** data: URLs, or null when the method isn't offered. */
  qr: Record<"gcash" | "maya", string | null>;
}
