/**
 * sseHub.ts — قناة SSE للتحديث الفوري
 * - للمشرفين: broadcastSseEvent يُرسل لجميع المشرفين المتصلين
 * - للزوار: sendVisitorSseEvent يُرسل لزائر محدد بـ sessionId
 */

import type { Response } from "express";

type SseClient = {
  res: Response;
  connectedAt: number;
};

type VisitorSseClient = {
  res: Response;
  sessionId: string;
  connectedAt: number;
};

// قائمة المشرفين المتصلين عبر SSE
const clients: SseClient[] = [];

// قائمة الزوار المتصلين عبر SSE
const visitorClients: VisitorSseClient[] = [];

/** تسجيل مشرف جديد في قناة SSE */
export function registerSseClient(res: Response): SseClient {
  const client: SseClient = { res, connectedAt: Date.now() };
  clients.push(client);
  return client;
}

/** إزالة مشرف من قناة SSE عند قطع الاتصال */
export function removeSseClient(client: SseClient): void {
  const idx = clients.indexOf(client);
  if (idx !== -1) clients.splice(idx, 1);
}

/** إرسال حدث لجميع المشرفين المتصلين */
export function broadcastSseEvent(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  const dead: SseClient[] = [];
  for (let i = 0; i < clients.length; i++) {
    try {
      clients[i].res.write(payload);
    } catch {
      dead.push(clients[i]);
    }
  }
  for (const d of dead) {
    const idx = clients.indexOf(d);
    if (idx !== -1) clients.splice(idx, 1);
  }
}

/** عدد المشرفين المتصلين حالياً */
export function getSseClientCount(): number {
  return clients.length;
}

// ===== Visitor SSE =====

/** تسجيل زائر جديد في قناة SSE */
export function registerVisitorSseClient(res: Response, sessionId: string): VisitorSseClient {
  const client: VisitorSseClient = { res, sessionId, connectedAt: Date.now() };
  visitorClients.push(client);
  return client;
}

/** إزالة زائر من قناة SSE */
export function removeVisitorSseClient(client: VisitorSseClient): void {
  const idx = visitorClients.indexOf(client);
  if (idx !== -1) visitorClients.splice(idx, 1);
}

/** إرسال حدث لزائر محدد بـ sessionId */
export function sendVisitorSseEvent(sessionId: string, event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  const dead: VisitorSseClient[] = [];
  for (let i = 0; i < visitorClients.length; i++) {
    if (visitorClients[i].sessionId !== sessionId) continue;
    try {
      visitorClients[i].res.write(payload);
    } catch {
      dead.push(visitorClients[i]);
    }
  }
  for (const d of dead) {
    const idx = visitorClients.indexOf(d);
    if (idx !== -1) visitorClients.splice(idx, 1);
  }
}
