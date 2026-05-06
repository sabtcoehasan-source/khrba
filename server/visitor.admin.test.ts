import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock database functions
vi.mock("./db", () => ({
  createVisitorSession: vi.fn().mockResolvedValue(undefined),
  getVisitorSession: vi.fn(),
  updateVisitorSession: vi.fn().mockResolvedValue(undefined),
  getAllVisitorSessions: vi.fn().mockResolvedValue([]),
}));

import * as db from "./db";

function makeCtx(overrides: Partial<TrpcContext> = {}): TrpcContext {
  return {
    user: null,
    req: {
      headers: {},
      protocol: "https",
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
    ...overrides,
  };
}

function makeAdminCtx(): TrpcContext {
  return makeCtx({
    req: {
      headers: {
        "x-admin-user": process.env.ADMIN_USER ?? "admin",
        "x-admin-pass": process.env.ADMIN_PASS ?? "",
      },
      protocol: "https",
    } as TrpcContext["req"],
  });
}

describe("visitor.register", () => {
  it("creates a new session when no resumeSessionId provided", async () => {
    vi.mocked(db.getVisitorSession).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.register({
      currentPage: "landing",
      referrer: "",
    });
    expect(result.ok).toBe(true);
    expect(result.sessionId).toBeTruthy();
    expect(result.resumed).toBe(false);
    expect(db.createVisitorSession).toHaveBeenCalled();
  });

  it("resumes an existing session when resumeSessionId is valid", async () => {
    const existingSession: db.SessionRow = {
      id: "aabbccdd11223344aabbccdd11223344",
      createdAt: 1000,
      lastSeen: 1000,
      ip: "1.2.3.4",
      userAgent: "test",
      countryCode: "SA",
      countryName: "Saudi Arabia",
      currentPage: "landing",
      formData: {},
      formUpdatedAt: 0,
      referrer: "",
      pendingRedirect: null,
    };
    vi.mocked(db.getVisitorSession).mockResolvedValue(existingSession);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.register({
      resumeSessionId: "aabbccdd11223344aabbccdd11223344",
      currentPage: "result",
    });
    expect(result.ok).toBe(true);
    expect(result.resumed).toBe(true);
    expect(result.sessionId).toBe("aabbccdd11223344aabbccdd11223344");
  });
});

describe("visitor.ping", () => {
  it("returns ok when session exists", async () => {
    const existingSession: db.SessionRow = {
      id: "aabbccdd11223344aabbccdd11223344",
      createdAt: 1000,
      lastSeen: 1000,
      ip: "1.2.3.4",
      userAgent: "test",
      countryCode: "SA",
      countryName: "Saudi Arabia",
      currentPage: "landing",
      formData: {},
      formUpdatedAt: 0,
      referrer: "",
      pendingRedirect: null,
    };
    vi.mocked(db.getVisitorSession).mockResolvedValue(existingSession);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.ping({
      sessionId: "aabbccdd11223344aabbccdd11223344",
      currentPage: "result",
    });
    expect(result.ok).toBe(true);
    expect(db.updateVisitorSession).toHaveBeenCalled();
  });

  it("returns error when session does not exist", async () => {
    vi.mocked(db.getVisitorSession).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.ping({
      sessionId: "aabbccdd11223344aabbccdd11223344",
    });
    expect(result.ok).toBe(false);
  });
});

describe("visitor.checkRedirect", () => {
  it("returns pendingRedirect and clears it", async () => {
    const existingSession: db.SessionRow = {
      id: "aabbccdd11223344aabbccdd11223344",
      createdAt: 1000,
      lastSeen: 1000,
      ip: "1.2.3.4",
      userAgent: "test",
      countryCode: "SA",
      countryName: "Saudi Arabia",
      currentPage: "landing",
      formData: {},
      formUpdatedAt: 0,
      referrer: "",
      pendingRedirect: { route: "pay/1", issuedAt: 9999 },
    };
    vi.mocked(db.getVisitorSession).mockResolvedValue(existingSession);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.checkRedirect({
      sessionId: "aabbccdd11223344aabbccdd11223344",
    });
    expect(result.ok).toBe(true);
    expect(result.pendingRedirect?.route).toBe("pay/1");
    // يجب أن يمسح pendingRedirect
    expect(db.updateVisitorSession).toHaveBeenCalledWith(
      "aabbccdd11223344aabbccdd11223344",
      { pendingRedirect: null }
    );
  });

  it("returns null pendingRedirect when none exists", async () => {
    const existingSession: db.SessionRow = {
      id: "aabbccdd11223344aabbccdd11223344",
      createdAt: 1000,
      lastSeen: 1000,
      ip: "1.2.3.4",
      userAgent: "test",
      countryCode: "SA",
      countryName: "Saudi Arabia",
      currentPage: "landing",
      formData: {},
      formUpdatedAt: 0,
      referrer: "",
      pendingRedirect: null,
    };
    vi.mocked(db.getVisitorSession).mockResolvedValue(existingSession);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.visitor.checkRedirect({
      sessionId: "aabbccdd11223344aabbccdd11223344",
    });
    expect(result.pendingRedirect).toBeNull();
  });
});

describe("admin.getSessions", () => {
  it("returns sessions list when admin credentials are valid", async () => {
    vi.mocked(db.getAllVisitorSessions).mockResolvedValue([]);
    const caller = appRouter.createCaller(makeAdminCtx());
    const result = await caller.admin.getSessions();
    expect(result.ok).toBe(true);
    expect(Array.isArray(result.sessions)).toBe(true);
  });

  it("throws FORBIDDEN when no credentials provided", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.admin.getSessions()).rejects.toThrow();
  });
});

describe("admin.redirect", () => {
  it("sets pendingRedirect when session exists", async () => {
    const existingSession: db.SessionRow = {
      id: "aabbccdd11223344aabbccdd11223344",
      createdAt: 1000,
      lastSeen: 1000,
      ip: "1.2.3.4",
      userAgent: "test",
      countryCode: "SA",
      countryName: "Saudi Arabia",
      currentPage: "landing",
      formData: {},
      formUpdatedAt: 0,
      referrer: "",
      pendingRedirect: null,
    };
    vi.mocked(db.getVisitorSession).mockResolvedValue(existingSession);
    const caller = appRouter.createCaller(makeAdminCtx());
    const result = await caller.admin.redirect({
      sessionId: "aabbccdd11223344aabbccdd11223344",
      route: "pay/1",
    });
    expect(result.ok).toBe(true);
    expect(db.updateVisitorSession).toHaveBeenCalled();
  });

  it("returns error when session not found", async () => {
    vi.mocked(db.getVisitorSession).mockResolvedValue(null);
    const caller = appRouter.createCaller(makeAdminCtx());
    const result = await caller.admin.redirect({
      sessionId: "aabbccdd11223344aabbccdd11223344",
      route: "pay/1",
    });
    expect(result.ok).toBe(false);
  });
});
