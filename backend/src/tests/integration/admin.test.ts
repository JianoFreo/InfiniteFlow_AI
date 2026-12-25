import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const EMAIL = "owner@tweenly.co";
const PASSWORD = "a-long-admin-password";
process.env.ADMIN_EMAIL = "Owner@Tweenly.co";
process.env.ADMIN_PASSWORD = PASSWORD;

vi.mock("../../clients/jobService.client.js", () => ({
  jobService: {
    register: vi.fn(),
    adminOverview: vi.fn(),
    adminUsers: vi.fn(),
    adminJobs: vi.fn(),
    listProRequests: vi.fn(),
    decideProRequest: vi.fn(),
    adminMonitor: vi.fn(),
    adminControls: vi.fn(),
    saveSwitches: vi.fn(),
    savePlan: vi.fn(),
    banUser: vi.fn(),
    unbanUser: vi.fn(),
    addProDays: vi.fn(),
    endPro: vi.fn(),
    setDailyLimit: vi.fn(),
    blockedGuests: vi.fn(),
    blockGuest: vi.fn(),
    unblockGuest: vi.fn(),
    adminCancelJob: vi.fn(),
    storedSettings: vi.fn(),
    saveStoredSettings: vi.fn(),
    health: vi.fn(),
  },
}));
vi.mock("../../clients/mediaService.client.js", () => ({ mediaService: { health: vi.fn() } }));

const { jobService } = await import("../../clients/jobService.client.js");
const { createApp } = await import("../../app.js");
const { forgetSettings } = await import("../../services/admin/siteSettings.js");
const { ENV } = await import("../../config/env.js");
const { signAdminToken, signToken, verifyToken } = await import("../../utils/token.js");

const app = createApp();
const GUEST_KEY = "0123456789abcdef0123456789abcdef";
const ADMIN = `Bearer ${signAdminToken()}`;
// A normal account that somehow has the admin's email
const USER = `Bearer ${signToken({ id: 4, email: EMAIL, name: null })}`;
const login = (body: object, ip = "203.0.113.1") => request(app).post("/api/admin/login").set("X-Forwarded-For", ip).send(body);

beforeEach(() => {
  vi.resetAllMocks();
  forgetSettings();
  vi.mocked(jobService.storedSettings).mockResolvedValue({});
  ENV.ADMIN_PASSWORD = PASSWORD;
});

describe("admin login", () => {
  it("gives a token that opens the admin API", async () => {
    vi.mocked(jobService.listProRequests).mockResolvedValue([]);
    const res = await login({ email: " Owner@tweenly.co ", password: PASSWORD });
    expect(res.status).toBe(200);
    expect((await request(app).get("/api/admin/pro-requests").set("Authorization", `Bearer ${res.body.token}`)).status).toBe(200);
  });

  it("locks an address out after 5 wrong passwords, but not other addresses", async () => {
    for (let i = 0; i < 5; i += 1) expect((await login({ email: EMAIL, password: "wrong" }, "203.0.113.2")).status).toBe(401);
    expect((await login({ email: EMAIL, password: PASSWORD }, "203.0.113.2")).status).toBe(429);
    expect((await login({ email: EMAIL, password: PASSWORD }, "203.0.113.3")).status).toBe(200);
  });

  it("stays off with a missing or short password, even for old tokens", async () => {
    for (const password of ["", "short"]) {
      ENV.ADMIN_PASSWORD = password;
      expect((await login({ email: EMAIL, password })).status).toBe(503);
      expect((await request(app).get("/api/admin/overview").set("Authorization", `Bearer ${signAdminToken()}`)).status).toBe(401);
    }
  });

  it("ends every session when the password changes", async () => {
    ENV.ADMIN_PASSWORD = "another-long-password";
    expect((await request(app).get("/api/admin/overview").set("Authorization", ADMIN)).status).toBe(401);
  });
});

describe("the admin is not a user", () => {
  const routes = [
    ["get", "/api/admin/overview"],
    ["get", "/api/admin/users"],
    ["get", "/api/admin/videos"],
    ["get", "/api/admin/pro-requests"],
    ["post", "/api/admin/pro-requests/1/approve"],
    ["post", "/api/admin/pro-requests/1/reject"],
    ["get", "/api/admin/monitor"],
    ["get", "/api/admin/controls"],
    ["put", "/api/admin/controls"],
    ["put", "/api/admin/controls/plans/pro"],
    ["put", "/api/admin/users/4/ban"],
    ["delete", "/api/admin/users/4/ban"],
    ["post", "/api/admin/users/4/pro"],
    ["delete", "/api/admin/users/4/pro"],
    ["put", "/api/admin/users/4/daily-limit"],
    ["get", "/api/admin/guests/blocked"],
    ["put", `/api/admin/guests/${GUEST_KEY}/ban`],
    ["delete", `/api/admin/guests/${GUEST_KEY}/ban`],
    ["post", "/api/admin/videos/7/cancel"],
    ["get", "/api/admin/settings"],
    ["put", "/api/admin/settings/login"],
    ["put", "/api/admin/settings/price"],
    ["put", "/api/admin/settings/alerts"],
    ["post", "/api/admin/settings/test-alerts"],
    ["put", "/api/admin/settings/qr/gcash"],
  ] as const;

  it.each(routes)("%s %s is closed to guests, users and forged tokens", async (method, url) => {
    expect((await request(app)[method](url).set("X-Guest-Id", "test-guest-id-0001")).status).toBe(401);
    expect((await request(app)[method](url).set("Authorization", USER)).status).toBe(401);
    expect((await request(app)[method](url).set("Authorization", `${ADMIN}x`)).status).toBe(401);
    for (const [name, call] of Object.entries(jobService)) if (name !== "storedSettings") expect(call, name).not.toHaveBeenCalled();
  });

  it("can't use the admin token as a user, or sign up with the admin's email", async () => {
    expect(verifyToken(signAdminToken())).toBeNull();
    expect((await request(app).post("/api/auth/register").send({ email: "OWNER@tweenly.co", password: "longenough" })).status).toBe(409);
    expect(jobService.register).not.toHaveBeenCalled();
  });
});

describe("admin pages", () => {
  it("lists, searches and decides", async () => {
    vi.mocked(jobService.adminUsers).mockResolvedValue([]);
    vi.mocked(jobService.adminJobs).mockResolvedValue([]);
    const get = (url: string) => request(app).get(url).set("Authorization", ADMIN);
    expect((await get("/api/admin/users?search=ana")).body).toEqual({ users: [] });
    expect(jobService.adminUsers).toHaveBeenCalledWith("ana");
    expect((await get("/api/admin/videos")).body).toEqual({ videos: [] });
    await request(app).post("/api/admin/pro-requests/1/approve").set("Authorization", ADMIN);
    await request(app).post("/api/admin/pro-requests/1/reject").set("Authorization", ADMIN);
    expect(vi.mocked(jobService.decideProRequest).mock.calls).toEqual([[1, "approve"], [1, "reject"]]);
  });
});

describe("admin controls", () => {
  const send = (method: "put" | "post" | "delete", url: string, body?: object) =>
    request(app)[method](`/api/admin${url}`).set("Authorization", ADMIN).send(body);
  const limits = { dailySeconds: 60, maxClipSeconds: 10, maxFactor: 2, maxActive: 1 };

  it("saves switches and limits, and nothing else that was sent along", async () => {
    const switches = { videosOn: false, signupsOn: true, paymentsOn: true };
    expect((await send("put", "/controls", { ...switches, message: " Back at 8 PM ", extra: 1 })).status).toBe(200);
    expect(jobService.saveSwitches).toHaveBeenCalledWith({ ...switches, message: "Back at 8 PM" });
    expect((await send("put", "/controls/plans/guest", { enabled: false, ...limits, extra: 1 })).status).toBe(200);
    expect(jobService.savePlan).toHaveBeenCalledWith("guest", { enabled: false, ...limits });
  });

  it("refuses bad values before job-service sees them", async () => {
    const bad = [
      ["put", "/controls", { videosOn: "no", signupsOn: true, paymentsOn: true }],
      ["put", "/controls/plans/gold", { enabled: true, ...limits }],
      ["put", "/controls/plans/free", limits],
      ["put", "/controls/plans/free", { enabled: true, ...limits, dailySeconds: -1 }],
      ["put", "/controls/plans/free", { enabled: true, ...limits, maxFactor: 9 }],
      ["put", "/controls/plans/free", { enabled: true, ...limits, maxActive: 1.5 }],
      ["put", "/controls/plans/free", { enabled: true, ...limits, maxClipSeconds: "10" }],
      ["put", "/users/abc/ban", {}],
      ["post", "/users/4/pro", { days: 0 }],
      ["put", "/users/4/daily-limit", {}],
      ["put", "/users/4/daily-limit", { dailySeconds: -1 }],
      ["put", "/guests/u:4/ban", {}],
      ["post", "/videos/0/cancel", {}],
    ] as const;
    for (const [method, url, body] of bad) expect((await send(method, url, body)).status, `${url} ${JSON.stringify(body)}`).toBe(400);
    for (const [name, call] of Object.entries(jobService)) if (name !== "storedSettings") expect(call, name).not.toHaveBeenCalled();
  });

  it("bans, unbans, changes Pro and cancels", async () => {
    await send("put", "/users/4/ban", { reason: " Spam ", blockGuest: true });
    await send("delete", "/users/4/ban");
    await send("post", "/users/4/pro", { days: 7 });
    await send("delete", "/users/4/pro");
    await send("put", "/users/4/daily-limit", { dailySeconds: null });
    await send("put", `/guests/${GUEST_KEY}/ban`, { reason: "" });
    await send("delete", `/guests/${GUEST_KEY}/ban`);
    expect((await send("post", "/videos/7/cancel")).body).toEqual({ ok: true });
    expect(jobService.banUser).toHaveBeenCalledWith(4, { reason: "Spam", blockGuest: true });
    expect(jobService.unbanUser).toHaveBeenCalledWith(4);
    expect(jobService.addProDays).toHaveBeenCalledWith(4, 7);
    expect(jobService.endPro).toHaveBeenCalledWith(4);
    expect(jobService.setDailyLimit).toHaveBeenCalledWith(4, null);
    expect(jobService.blockGuest).toHaveBeenCalledWith(GUEST_KEY, { reason: null });
    expect(jobService.unblockGuest).toHaveBeenCalledWith(GUEST_KEY);
    expect(jobService.adminCancelJob).toHaveBeenCalledWith(7);
  });

  it("still shows which service is down when job-service doesn't answer", async () => {
    vi.mocked(jobService.health).mockRejectedValue(new Error("refused"));
    vi.mocked(jobService.adminMonitor).mockRejectedValue(new Error("refused"));
    const res = await request(app).get("/api/admin/monitor").set("Authorization", ADMIN);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ services: { bff: "UP", jobService: "DOWN" }, activity: null });
  });
});
