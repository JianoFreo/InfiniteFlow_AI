import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const PASSWORD = "a-long-admin-password";
process.env.ADMIN_EMAIL = "owner@tweenly.co";
process.env.ADMIN_PASSWORD = PASSWORD;
process.env.BREVO_API_KEY = "brevo-from-env";
process.env.EMAIL_FROM = "alerts@tweenly.co";
process.env.TELEGRAM_BOT_TOKEN = "";
process.env.PAYMENT_QR_DIR = "no-such-folder";

/** What job-service would keep. */
let db: Record<string, string> = {};
const logs: string[] = [];
vi.mock("../../clients/jobService.client.js", () => ({
  jobService: {
    storedSettings: vi.fn(),
    saveStoredSettings: vi.fn(),
    usage: vi.fn(),
    latestProRequest: vi.fn(),
    register: vi.fn(),
  },
}));

const { jobService } = await import("../../clients/jobService.client.js");
const { createApp } = await import("../../app.js");
const { ENV } = await import("../../config/env.js");
const { forgetSettings } = await import("../../services/admin/siteSettings.js");
const { serviceUsage } = await import("../helper/fixtures.js");
const { signToken } = await import("../../utils/token.js");

const app = createApp();
const PNG = `data:image/png;base64,${Buffer.from("\x89PNG\r\n\x1a\n0000", "latin1").toString("base64")}`;
let ip = 0;
const login = (email: string, password: string) =>
  request(app).post("/api/admin/login").set("X-Forwarded-For", `198.51.100.${(ip += 1)}`).send({ email, password });
let token = "";
const send = (method: "get" | "put" | "post", url: string, body?: object) =>
  request(app)[method](`/api/admin/settings${url}`).set("Authorization", `Bearer ${token}`).set("X-Forwarded-For", `198.51.100.${(ip += 1)}`).send(body);
/** Like a restart of the BFF: everything comes from the database again. */
const restart = () => forgetSettings();

beforeEach(async () => {
  db = {};
  logs.length = 0;
  ENV.ADMIN_PASSWORD = PASSWORD;
  vi.mocked(jobService.storedSettings).mockReset().mockImplementation(async () => ({ ...db }));
  vi.mocked(jobService.saveStoredSettings).mockReset().mockImplementation(async (values, log) => {
    Object.assign(db, values);
    logs.push(log);
  });
  vi.mocked(jobService.usage).mockResolvedValue(serviceUsage({ plan: "free" }));
  forgetSettings();
  token = (await login("owner@tweenly.co", PASSWORD)).body.token;
});

describe("admin login", () => {
  it("changes email and password, ends the old session, and survives a restart", async () => {
    const res = await send("put", "/login", { currentPassword: PASSWORD, email: " New@Tweenly.co ", newPassword: "another-long-password" });
    expect(res.status).toBe(200);
    restart();
    expect((await send("get", "")).status).toBe(401);
    token = res.body.token;
    expect((await send("get", "")).body.email).toBe("new@tweenly.co");
    expect((await login("owner@tweenly.co", PASSWORD)).status).toBe(401);
    expect((await login("new@tweenly.co", PASSWORD)).status).toBe(401);
    expect((await login("new@tweenly.co", "another-long-password")).status).toBe(200);
    expect((await request(app).post("/api/auth/register").send({ email: "new@tweenly.co", password: "longenough" })).status).toBe(409);
    expect(JSON.stringify([db, logs])).not.toMatch(/another-long-password|new@tweenly/);
  });

  it("needs the current password and a long new one", async () => {
    expect((await send("put", "/login", { currentPassword: "wrong", email: "x@y.co", newPassword: "another-long-password" })).status).toBe(403);
    expect((await send("put", "/login", { currentPassword: PASSWORD, email: "x@y.co", newPassword: "short" })).status).toBe(400);
    expect((await send("put", "/login", { currentPassword: PASSWORD, email: "nope" })).status).toBe(400);
    expect(db).toEqual({});
  });

  it("goes back to infra/.env when that login is changed: the way in after a forgotten password", async () => {
    await send("put", "/login", { currentPassword: PASSWORD, email: "new@tweenly.co", newPassword: "another-long-password" });
    ENV.ADMIN_PASSWORD = "reset-on-the-server";
    restart();
    expect((await login("owner@tweenly.co", "reset-on-the-server")).status).toBe(200);
    expect((await login("new@tweenly.co", "another-long-password")).status).toBe(401);
  });

  it("stays closed while the saved login can't be read, instead of accepting an old password", async () => {
    restart();
    vi.mocked(jobService.storedSettings).mockRejectedValue(new Error("refused"));
    expect((await login("owner@tweenly.co", PASSWORD)).status).toBe(503);
  });
});

describe("price, alerts and QR", () => {
  it("uses the new price right away", async () => {
    for (const price of [0, 1.5, "10", 100_001]) expect((await send("put", "/price", { price })).status).toBe(400);
    expect((await send("put", "/price", { price: 599 })).body.proPrice).toBe(599);
    expect(logs).toEqual(["Changed the Pro price from ₱499 to ₱599"]);
    restart();
    const usage = await request(app).get("/api/usage").set("X-Guest-Id", "test-guest-id-0001");
    expect(usage.body.proPriceLabel).toBe("₱599 / 30 days");
  });

  it("saves keys encrypted, never shows them, keeps the ones left out, and removes with null", async () => {
    const brevo = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 201 }));
    const form = { emailFrom: "me@tweenly.co", emailFromName: "Me", telegramChatId: "" };
    const res = await send("put", "/alerts", { ...form, brevoApiKey: "xkeysib-new-secret" });
    expect(res.body).toMatchObject({ brevoKeySet: true, emailFrom: "me@tweenly.co", telegramTokenSet: false });
    expect(JSON.stringify([res.body, db, logs])).not.toContain("new-secret");

    await send("put", "/alerts", form);
    restart();
    expect((await send("post", "/test-alerts")).body).toEqual({ email: true, telegram: null });
    expect(brevo.mock.calls[0]![1]!.headers).toMatchObject({ "api-key": "xkeysib-new-secret" });

    expect((await send("put", "/alerts", { ...form, brevoApiKey: null })).body.brevoKeySet).toBe(false);
    expect((await send("post", "/test-alerts")).body.email).toBeNull();
    expect((await send("put", "/alerts", { ...form, telegramBotToken: "1/../x" })).status).toBe(400);
    brevo.mockRestore();
  });

  it("puts a QR on the payment page and takes it off again, only with the password", async () => {
    const payment = () => request(app).get("/api/billing/payment").set("Authorization", `Bearer ${signToken({ id: 4, email: "a@b.co", name: null })}`);
    expect((await payment()).status).toBe(503);
    expect((await send("put", "/qr/gcash", { image: PNG })).status).toBe(403);
    expect((await send("put", "/qr/paypal", { currentPassword: PASSWORD, image: PNG })).status).toBe(400);
    expect((await send("put", "/qr/gcash", { currentPassword: PASSWORD, image: PNG.replace("png", "jpeg") })).status).toBe(400);
    expect((await send("put", "/qr/gcash", { currentPassword: PASSWORD, image: "data:image/svg+xml;base64,AAAA" })).status).toBe(400);
    expect((await send("put", "/qr/gcash", { currentPassword: PASSWORD, image: PNG })).status).toBe(200);
    restart();
    expect((await payment()).body.methods).toEqual([{ id: "gcash", label: "GCash", qr: PNG }]);
    await send("put", "/qr/gcash", { currentPassword: PASSWORD, image: null });
    expect((await payment()).status).toBe(503);
  });
});
