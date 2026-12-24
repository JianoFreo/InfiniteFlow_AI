import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { AxiosError, AxiosHeaders } from "axios";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Settings must exist before the app (and its ENV) is imported. Only GCash has a QR here.
const qrDir = mkdtempSync(path.join(tmpdir(), "tweenly-qr-"));
writeFileSync(path.join(qrDir, "gcash.png"), "fake-image");
process.env.PAYMENT_QR_DIR = qrDir;
process.env.ADMIN_EMAIL = "Owner@Tweenly.co";
process.env.PRO_PRICE_PHP = "499";
process.env.TELEGRAM_BOT_TOKEN = "";
process.env.BREVO_API_KEY = "";

vi.mock("../../clients/jobService.client.js", () => ({
  jobService: {
    usage: vi.fn(),
    health: vi.fn(),
    createProRequest: vi.fn(),
    latestProRequest: vi.fn(),
    listProRequests: vi.fn(),
    decideProRequest: vi.fn(),
  },
}));

const { jobService } = await import("../../clients/jobService.client.js");
const { createApp } = await import("../../app.js");
const { serviceUsage } = await import("../helper/fixtures.js");
const { signToken } = await import("../../utils/token.js");

const app = createApp();
const GUEST = "test-guest-id-0001";
const bearer = (email: string) => `Bearer ${signToken({ id: 4, email, name: null })}`;
const USER = bearer("a@b.co");
const ADMIN = bearer("owner@tweenly.co");

const proRequest = {
  id: 1,
  userId: 4,
  email: "a@b.co",
  method: "gcash" as const,
  reference: "1234567890123",
  amount: 49_900,
  days: 30,
  status: "pending" as const,
  createdAt: "2026-12-25T10:00:00Z",
  decidedAt: null,
};

beforeEach(() => {
  vi.resetAllMocks();
});
afterAll(() => rmSync(qrDir, { recursive: true, force: true }));

describe("GET /api/usage", () => {
  it("returns the caller's usage with billing switched on and the real price", async () => {
    vi.mocked(jobService.usage).mockResolvedValue(serviceUsage());
    const res = await request(app).get("/api/usage").set("X-Guest-Id", GUEST);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ plan: "guest", billingEnabled: true, remainingSeconds: 30, proPriceLabel: "₱499 / 30 days" });
    expect(vi.mocked(jobService.usage).mock.calls[0]![0]).toBe(`g:${GUEST}`);
  });
});

describe("paying for Pro", () => {
  const pay = (body: object) => request(app).post("/api/billing/requests").set("Authorization", USER).send(body);

  it("sends guests to sign up first, and doesn't show them the QR", async () => {
    expect((await request(app).get("/api/billing/payment").set("X-Guest-Id", GUEST)).status).toBe(401);
    expect((await request(app).post("/api/billing/requests").set("X-Guest-Id", GUEST).send({})).status).toBe(401);
  });

  it("offers only the methods that have a QR image", async () => {
    vi.mocked(jobService.latestProRequest).mockResolvedValue(null);
    const res = await request(app).get("/api/billing/payment").set("Authorization", USER);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      priceLabel: "₱499 / 30 days",
      methods: [{ id: "gcash", label: "GCash", qr: `data:image/png;base64,${Buffer.from("fake-image").toString("base64")}` }],
      latest: null,
    });
  });

  it("files the request under the logged-in account at the server's price", async () => {
    vi.mocked(jobService.createProRequest).mockResolvedValue(proRequest);
    const res = await pay({ method: "gcash", reference: "1234 567 890123", userId: 99, amount: 1, days: 366 });
    expect(res.status).toBe(201);
    expect(jobService.createProRequest).toHaveBeenCalledWith({
      userId: 4,
      method: "gcash",
      reference: "1234567890123",
      amount: 49_900,
      days: 30,
    });
  });

  it("refuses a missing method or a bad reference number", async () => {
    for (const body of [{}, { method: "maya", reference: "1234567890123" }, { method: "gcash" }, { method: "gcash", reference: "12<b>" }]) {
      expect((await pay(body)).status).toBe(400);
    }
    expect(jobService.createProRequest).not.toHaveBeenCalled();
  });

  it("passes on why job-service refused it", async () => {
    const config = { headers: new AxiosHeaders() };
    vi.mocked(jobService.createProRequest).mockRejectedValue(
      new AxiosError("409", undefined, config, null, { status: 409, statusText: "", headers: {}, config, data: { message: "already used" } }),
    );
    const res = await pay({ method: "gcash", reference: "1234567890123" });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe("already used");
  });
});

describe("admin", () => {
  const routes = [
    ["get", "/api/admin/pro-requests"],
    ["post", "/api/admin/pro-requests/1/approve"],
    ["post", "/api/admin/pro-requests/1/reject"],
  ] as const;

  it.each(routes)("%s %s is closed to guests, other accounts and forged tokens", async (method, url) => {
    expect((await request(app)[method](url)).status).toBe(401);
    expect((await request(app)[method](url).set("X-Guest-Id", GUEST)).status).toBe(401);
    expect((await request(app)[method](url).set("Authorization", USER)).status).toBe(403);
    expect((await request(app)[method](url).set("Authorization", `${ADMIN}x`)).status).toBe(401);
    expect(jobService.listProRequests).not.toHaveBeenCalled();
    expect(jobService.decideProRequest).not.toHaveBeenCalled();
  });

  it("lists, approves and rejects", async () => {
    vi.mocked(jobService.listProRequests).mockResolvedValue([proRequest]);
    vi.mocked(jobService.decideProRequest).mockResolvedValue({ ...proRequest, status: "approved" });
    expect((await request(app).get(routes[0][1]).set("Authorization", ADMIN)).body.requests).toHaveLength(1);
    expect((await request(app).post(routes[1][1]).set("Authorization", ADMIN)).body.request.status).toBe("approved");
    await request(app).post(routes[2][1]).set("Authorization", ADMIN);
    expect(vi.mocked(jobService.decideProRequest).mock.calls).toEqual([[1, "approve"], [1, "reject"]]);
  });
});
