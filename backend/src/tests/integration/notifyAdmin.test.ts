import axios from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

process.env.ADMIN_EMAIL = "owner@tweenly.co";
process.env.APP_URL = "https://tweenly.test";
process.env.TELEGRAM_BOT_TOKEN = "bot-secret";
process.env.TELEGRAM_CHAT_ID = "42";
process.env.BREVO_API_KEY = "brevo-secret";
process.env.EMAIL_FROM = "alerts@tweenly.co";
process.env.EMAIL_FROM_NAME = "Tweenly";

const { ENV } = await import("../../config/env.js");
const { notifyAdmin } = await import("../../services/billing/notifyAdmin.js");

const payment = {
  id: 1,
  userId: 4,
  email: "<b>a</b>@b.co",
  method: "gcash" as const,
  reference: "1234567890123",
  amount: 49_900,
  days: 30,
  status: "pending" as const,
  createdAt: "2026-12-25T10:00:00Z",
  decidedAt: null,
};

const telegram = vi.spyOn(axios, "post");
const brevo = vi.spyOn(globalThis, "fetch");
const errors = vi.spyOn(console, "error");

beforeEach(() => {
  telegram.mockReset().mockResolvedValue({});
  brevo.mockReset().mockResolvedValue(new Response("{}", { status: 201 }));
  errors.mockReset().mockReturnValue(undefined);
});
afterEach(() => {
  ENV.BREVO_API_KEY = "brevo-secret";
});

it("alerts the admin on Telegram and by email", async () => {
  await notifyAdmin(payment);
  expect(telegram.mock.calls[0]![1]).toMatchObject({ chat_id: "42", text: expect.stringContaining("1234567890123") });

  const [url, init] = brevo.mock.calls[0]!;
  expect(url).toBe("https://api.brevo.com/v3/smtp/email");
  expect(init!.headers).toMatchObject({ "api-key": "brevo-secret" });
  const body = JSON.parse(init!.body as string);
  expect(body).toMatchObject({ sender: { name: "Tweenly", email: "alerts@tweenly.co" }, to: [{ email: "owner@tweenly.co" }] });
  expect(body.subject).toContain("₱499 GCash");
  expect(body.htmlContent).toContain("https://tweenly.test/admin");
  expect(body.htmlContent).toContain("&lt;b&gt;a");
});

it("still sends one when the other fails, and never throws or logs a key", async () => {
  telegram.mockRejectedValue(new Error("down"));
  await notifyAdmin(payment);
  expect(brevo).toHaveBeenCalledTimes(1);

  telegram.mockResolvedValue({});
  brevo.mockResolvedValueOnce(new Response("bad key", { status: 401 }));
  await notifyAdmin(payment);
  brevo.mockRejectedValueOnce(new Error("offline"));
  await notifyAdmin(payment);
  expect(telegram).toHaveBeenCalledTimes(3);
  expect(errors).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(errors.mock.calls)).not.toContain("secret");
});

it("sends no email without a Brevo key", async () => {
  ENV.BREVO_API_KEY = undefined;
  await notifyAdmin(payment);
  expect(brevo).not.toHaveBeenCalled();
  expect(telegram).toHaveBeenCalledTimes(1);
});
