import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * جدول جلسات الزوار — يحل محل data/sessions.json في النسخة PHP
 * ملاحظة: TiDB لا يدعم JSON DEFAULT values، لذا نستخدم text للحقول JSON
 */
export const visitorSessions = mysqlTable("visitor_sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  createdAt: int("createdAt").notNull(),
  lastSeen: int("lastSeen").notNull(),
  ip: varchar("ip", { length: 64 }).default("").notNull(),
  userAgent: text("userAgent"),
  countryCode: varchar("countryCode", { length: 8 }).default("").notNull(),
  countryName: varchar("countryName", { length: 128 }).default("").notNull(),
  currentPage: varchar("currentPage", { length: 256 }).default("landing").notNull(),
  formData: text("formData"),          // JSON string stored as text
  formUpdatedAt: int("formUpdatedAt").default(0).notNull(),
  referrer: varchar("referrer", { length: 512 }).default("").notNull(),
  pendingRedirect: text("pendingRedirect"), // JSON string or null
});

export type VisitorSession = typeof visitorSessions.$inferSelect;
export type InsertVisitorSession = typeof visitorSessions.$inferInsert;
