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
  },
}));

const { jobService } = await import("../../clients/jobService.client.js");
const { createApp } = await import("../../app.js");
const { ENV } = await import("../../config/env.js");
const { signAdminToken, signToken, verifyToken } = await import("../../utils/token.js");

const app = createApp();
const ADMIN = `Bearer ${signAdminToken()}`;
// A normal account that somehow has the admin's email
const USER = `Bearer ${signToken({ id: 4, email: EMAIL, name: null })}`;
const login = (body: object, ip = "203.0.113.1") => request(app).post("/api/admin/login").set("X-Forwarded-For", ip).send(body);

beforeEach(() => {
  vi.resetAllMocks();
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
  ] as const;

  it.each(routes)("%s %s is closed to guests, users and forged tokens", async (method, url) => {
    expect((await request(app)[method](url).set("X-Guest-Id", "test-guest-id-0001")).status).toBe(401);
    expect((await request(app)[method](url).set("Authorization", USER)).status).toBe(401);
    expect((await request(app)[method](url).set("Authorization", `${ADMIN}x`)).status).toBe(401);
    for (const call of Object.values(jobService)) expect(call).not.toHaveBeenCalled();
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
