/**
 * sseHub.ts — قناة SSE للتحديث الفوري للوحة التحكم
 * تُرسل أحداث لجميع المشرفين المتصلين فور تحديث أي جلسة زائر
 */

import type { Response } from "express";

type SseClient = {
  res: Response;
  connectedAt: number;
};

// قائمة المشرفين المتصلين عبر SSE
const clients: SseClient[] = [];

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
  // تنظيف الاتصالات المنتهية
  for (const d of dead) {
    const idx = clients.indexOf(d);
    if (idx !== -1) clients.splice(idx, 1);
  }
}

/** عدد المشرفين المتصلين حالياً */
export function getSseClientCount(): number {
  return clients.length;
}
