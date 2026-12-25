import axios from "axios";
import request from "supertest";
import { beforeEach, expect, it, vi } from "vitest";

process.env.ADMIN_EMAIL = "owner@tweenly.co";
process.env.APP_URL = "https://tweenly.test";
process.env.TELEGRAM_BOT_TOKEN = "bot-secret";
process.env.TELEGRAM_CHAT_ID = "42";
process.env.BREVO_API_KEY = "brevo-secret";
process.env.EMAIL_FROM = "alerts@tweenly.co";

vi.mock("../../clients/jobService.client.js", () => ({ jobService: { createJob: vi.fn(), usage: vi.fn() } }));
vi.mock("../../clients/mediaService.client.js", () => ({ mediaService: { uploadStream: vi.fn(), deleteMedia: vi.fn() } }));

const { jobService } = await import("../../clients/jobService.client.js");
const { mediaService } = await import("../../clients/mediaService.client.js");
const { createApp } = await import("../../app.js");
const { signToken } = await import("../../utils/token.js");
const { serviceJob, serviceUsage } = await import("../helper/fixtures.js");

const app = createApp();
const telegram = vi.spyOn(axios, "post");
const brevo = vi.spyOn(globalThis, "fetch");
vi.spyOn(console, "error").mockReturnValue(undefined);

const upload = (headers: Record<string, string>) =>
  request(app).post("/api/jobs?factor=2").set(headers).attach("file", Buffer.from("x"), "a.mp4");
const GUEST = { "X-Guest-Id": "test-guest-id-0001" };
const USER = { Authorization: `Bearer ${signToken({ id: 4, email: "a@b.co", name: null })}` };

beforeEach(() => {
  telegram.mockReset().mockResolvedValue({});
  brevo.mockReset().mockResolvedValue(new Response("{}", { status: 201 }));
  vi.mocked(jobService.usage).mockReset().mockResolvedValue(serviceUsage());
  vi.mocked(jobService.createJob).mockReset().mockResolvedValue(serviceJob({ fileName: "<i>skate</i>.mp4" }));
  vi.mocked(mediaService.uploadStream).mockReset().mockResolvedValue({ id: 3 } as never);
  vi.mocked(mediaService.deleteMedia).mockReset().mockResolvedValue();
});

it.each([
  ["guest", GUEST, "Guest"],
  ["free", USER, "a@b.co (Free)"],
  ["pro", USER, "a@b.co (Pro)"],
] as const)("alerts the admin on Telegram and by email for a %s video", async (plan, headers, from) => {
  vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ plan }));
  expect((await upload(headers)).status).toBe(201);

  await vi.waitFor(() => expect(brevo).toHaveBeenCalledTimes(1));
  expect(telegram).toHaveBeenCalledTimes(1);
  const { chat_id, text } = telegram.mock.calls[0]![1] as { chat_id: string; text: string };
  expect(chat_id).toBe("42");
  expect(text).toContain(`From: ${from}`);

  const body = JSON.parse(brevo.mock.calls[0]![1]!.body as string);
  expect(body.to).toEqual([{ email: "owner@tweenly.co" }]);
  expect(body.subject).toContain(from);
  expect(body.htmlContent).toContain("&lt;i&gt;skate");
  expect(body.htmlContent).toContain("https://tweenly.test/admin?page=videos");
});

it("accepts the video even when both alerts fail", async () => {
  telegram.mockRejectedValue(new Error("down"));
  brevo.mockRejectedValue(new Error("offline"));
  expect((await upload(GUEST)).status).toBe(201);
});

it("sends nothing when the video was refused", async () => {
  vi.mocked(jobService.createJob).mockRejectedValue(new Error("boom"));
  expect((await upload(GUEST)).status).toBeGreaterThanOrEqual(400);
  expect(telegram).not.toHaveBeenCalled();
  expect(brevo).not.toHaveBeenCalled();
});
