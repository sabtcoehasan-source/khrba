import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, visitorSessions, InsertVisitorSession, VisitorSession } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) { console.error("[Database] Failed to upsert user:", error); throw error; }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot get user: database not available"); return undefined; }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Visitor Sessions ────────────────────────────────────────────────────────

function parseFormData(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, unknown>; } catch { return {}; }
}

function parsePendingRedirect(raw: string | null | undefined): { route: string; issuedAt: number } | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as { route: string; issuedAt: number }; } catch { return null; }
}

export type SessionRow = {
  id: string;
  createdAt: number;
  lastSeen: number;
  ip: string;
  userAgent: string;
  countryCode: string;
  countryName: string;
  currentPage: string;
  formData: Record<string, unknown>;
  formUpdatedAt: number;
  referrer: string;
  pendingRedirect: { route: string; issuedAt: number } | null;
  online?: boolean;
};

function toSessionRow(r: VisitorSession): SessionRow {
  return {
    id: r.id,
    createdAt: r.createdAt,
    lastSeen: r.lastSeen,
    ip: r.ip,
    userAgent: r.userAgent ?? "",
    countryCode: r.countryCode,
    countryName: r.countryName,
    currentPage: r.currentPage,
    formData: parseFormData(r.formData),
    formUpdatedAt: r.formUpdatedAt,
    referrer: r.referrer,
    pendingRedirect: parsePendingRedirect(r.pendingRedirect),
  };
}

export async function createVisitorSession(data: {
  id: string;
  ip: string;
  userAgent: string;
  countryCode: string;
  countryName: string;
  currentPage: string;
  formData: Record<string, unknown>;
  referrer: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const now = Math.floor(Date.now() / 1000);
  await db.insert(visitorSessions).values({
    id: data.id,
    createdAt: now,
    lastSeen: now,
    ip: data.ip,
    userAgent: data.userAgent,
    countryCode: data.countryCode,
    countryName: data.countryName,
    currentPage: data.currentPage,
    formData: JSON.stringify(data.formData),
    formUpdatedAt: Object.keys(data.formData).length > 0 ? now : 0,
    referrer: data.referrer,
    pendingRedirect: null,
  });
}

export async function getVisitorSession(id: string): Promise<SessionRow | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(visitorSessions).where(eq(visitorSessions.id, id)).limit(1);
  return result.length > 0 ? toSessionRow(result[0]) : null;
}

export async function updateVisitorSession(id: string, updates: {
  lastSeen?: number;
  currentPage?: string;
  formData?: Record<string, unknown>;
  formUpdatedAt?: number;
  ip?: string;
  userAgent?: string;
  countryCode?: string;
  countryName?: string;
  pendingRedirect?: { route: string; issuedAt: number } | null;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const set: Record<string, unknown> = {};
  if (updates.lastSeen !== undefined) set.lastSeen = updates.lastSeen;
  if (updates.currentPage !== undefined) set.currentPage = updates.currentPage;
  if (updates.formData !== undefined) set.formData = JSON.stringify(updates.formData);
  if (updates.formUpdatedAt !== undefined) set.formUpdatedAt = updates.formUpdatedAt;
  if (updates.ip !== undefined) set.ip = updates.ip;
  if (updates.userAgent !== undefined) set.userAgent = updates.userAgent;
  if (updates.countryCode !== undefined) set.countryCode = updates.countryCode;
  if (updates.countryName !== undefined) set.countryName = updates.countryName;
  if ('pendingRedirect' in updates) set.pendingRedirect = updates.pendingRedirect ? JSON.stringify(updates.pendingRedirect) : null;
  if (Object.keys(set).length === 0) return;
  await db.update(visitorSessions).set(set).where(eq(visitorSessions.id, id));
}

export async function getAllVisitorSessions(): Promise<SessionRow[]> {
  const db = await getDb();
  if (!db) return [];
  const result = await db.select().from(visitorSessions).orderBy(visitorSessions.lastSeen);
  return result.map(toSessionRow);
}

/** حذف جلسة زائر نهائياً من قاعدة البيانات */
export async function deleteVisitorSession(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(visitorSessions).where(eq(visitorSessions.id, id));
}
