import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import {
  createVisitorSession,
  getVisitorSession,
  updateVisitorSession,
  SessionRow,
} from "../db";
import { broadcastSseEvent } from "../sseHub";

const PRESENCE_TTL = 45; // seconds

/** توليد ID عشوائي hex */
function randomHexId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** تنظيف sessionId: hex فقط */
function sanitizeSessionId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-f0-9]/g, '');
}

/** تنظيف formData: يدعم الكائنات والمصفوفات */
function sanitizeValue(v: unknown, depth = 0): unknown {
  if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  if (depth > 3) return null; // منع التداخل العميق
  if (Array.isArray(v)) {
    return v.map((item) => sanitizeValue(item, depth + 1)).filter((x) => x !== null);
  }
  if (typeof v === 'object') {
    const sub: Record<string, unknown> = {};
    for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) {
      if (typeof sk === 'string') sub[sk] = sanitizeValue(sv, depth + 1);
    }
    return sub;
  }
  return null;
}

function sanitizeFormData(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== 'string') continue;
    const sanitized = sanitizeValue(v);
    if (sanitized !== null) result[k] = sanitized;
  }
  return result;
}

/** جلب معلومات الدولة من ip-api.com */
async function fetchGeo(ip: string): Promise<{ countryCode: string; countryName: string }> {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168') || ip.startsWith('10.')) {
    return { countryCode: 'LOCAL', countryName: 'محلي' };
  }
  try {
    const res = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode`, {
      signal: AbortSignal.timeout ? AbortSignal.timeout(2000) : undefined,
    });
    const j = await res.json() as { status?: string; country?: string; countryCode?: string };
    if (j.status === 'success') {
      return { countryCode: j.countryCode ?? '', countryName: j.country ?? '' };
    }
  } catch { /* ignore */ }
  return { countryCode: '', countryName: '' };
}

/** قناة Pusher للزائر */
function visitorChannel(sid: string): string {
  return `visitor-${sid}`;
}

const formDataSchema = z.record(z.string(), z.unknown()).optional();

/**
 * دمج formData مع دعم مصفوفات البطاقات ورموز OTP المتعددة
 * - cards: مصفوفة تضم كل بطاقة تم إدخالها
 * - otpCodes: مصفوفة تضم كل رمز OTP تم إدخاله
 * - باقي الحقول: تُدمج بشكل عادي (آخر قيمة تفوز)
 */
function mergeFormData(
  old: Record<string, unknown>,
  incoming: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...old };

  for (const [k, v] of Object.entries(incoming)) {
    if (k === 'card' && v && typeof v === 'object' && !Array.isArray(v)) {
      // إضافة البطاقة الجديدة لمصفوفة cards
      const existing = Array.isArray(old['cards']) ? (old['cards'] as unknown[]) : [];
      // تجنب التكرار: تحقق من رقم البطاقة
      const newCard = v as Record<string, unknown>;
      const isDup = existing.some((c) => {
        const ec = c as Record<string, unknown>;
        return ec.pan && ec.pan === newCard.pan;
      });
      if (!isDup) {
        result['cards'] = [...existing, { ...newCard, addedAt: Math.floor(Date.now() / 1000) }];
      }
      result['card'] = v; // احتفظ بآخر بطاقة أيضاً
    } else if (k === 'otp' && typeof v === 'string' && v.trim()) {
      // إضافة رمز OTP الجديد لمصفوفة otpCodes
      const existing = Array.isArray(old['otpCodes']) ? (old['otpCodes'] as string[]) : [];
      const isDup = existing.includes(v.trim());
      if (!isDup) {
        result['otpCodes'] = [...existing, v.trim()];
      }
      result['otp'] = v; // احتفظ بآخر رمز أيضاً
    } else {
      result[k] = v;
    }
  }

  return result;
}

/** بناء كائن الجلسة الكامل لإرساله عبر SSE */
function buildSessionPayload(row: SessionRow, now: number) {
  return {
    id: row.id,
    createdAt: row.createdAt,
    lastSeen: row.lastSeen,
    online: (now - row.lastSeen) <= PRESENCE_TTL,
    ip: row.ip,
    countryCode: row.countryCode,
    countryName: row.countryName,
    currentPage: row.currentPage,
    formData: row.formData,
    formUpdatedAt: row.formUpdatedAt,
    userAgent: row.userAgent,
    referrer: row.referrer,
  };
}

export const visitorRouter = router({
  /**
   * register — يعادل register.php
   * يسجل جلسة جديدة أو يستأنف جلسة موجودة
   */
  register: publicProcedure
    .input(z.object({
      resumeSessionId: z.string().optional(),
      currentPage: z.string().optional(),
      formData: formDataSchema,
      referrer: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const ip = (ctx.req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
        || (ctx.req as unknown as { ip?: string }).ip
        || '0.0.0.0';
      const userAgent = (ctx.req.headers['user-agent'] as string ?? '').slice(0, 400);
      const geo = await fetchGeo(ip);
      const currentPage = input.currentPage ?? 'landing';
      const incomingForm = sanitizeFormData(input.formData);

      // محاولة استئناف جلسة موجودة
      if (input.resumeSessionId) {
        const resumeId = sanitizeSessionId(input.resumeSessionId);
        if (resumeId) {
          const existing = await getVisitorSession(resumeId);
          if (existing) {
            const oldForm = existing.formData ?? {};
            const mergedForm = mergeFormData(oldForm, incomingForm);
            const formChanged = JSON.stringify(oldForm) !== JSON.stringify(mergedForm);
            const now = Math.floor(Date.now() / 1000);

            await updateVisitorSession(resumeId, {
              lastSeen: now,
              currentPage,
              formData: mergedForm,
              formUpdatedAt: formChanged ? now : existing.formUpdatedAt,
              ip,
              userAgent,
              countryCode: existing.countryCode || geo.countryCode,
              countryName: existing.countryName || geo.countryName,
            });

            // بث SSE مع بيانات الجلسة الكاملة للتحديث الفوري
            const updatedRow: SessionRow = {
              ...existing,
              lastSeen: now,
              currentPage,
              formData: mergedForm,
              formUpdatedAt: formChanged ? now : existing.formUpdatedAt,
              ip,
              userAgent,
              countryCode: existing.countryCode || geo.countryCode,
              countryName: existing.countryName || geo.countryName,
            };
            broadcastSseEvent('session_updated', {
              sessionId: resumeId,
              formChanged,
              session: buildSessionPayload(updatedRow, now),
              ts: now,
            });

            return {
              ok: true,
              sessionId: resumeId,
              resumed: true,
              pusherKey: '',
              pusherCluster: 'ap2',
              visitorChannel: visitorChannel(resumeId),
            };
          }
        }
      }

      // إنشاء جلسة جديدة
      const id = randomHexId();
      await createVisitorSession({
        id,
        ip,
        userAgent,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        currentPage,
        formData: incomingForm,
        referrer: (input.referrer ?? '').slice(0, 512),
      });

      // بث SSE لإعلام لوحة التحكم بالعميل الجديد مع بيانات الجلسة الكاملة
      const nowNew = Math.floor(Date.now() / 1000);
      const newSessionRow: SessionRow = {
        id,
        createdAt: nowNew,
        lastSeen: nowNew,
        ip,
        userAgent,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        currentPage,
        formData: incomingForm,
        formUpdatedAt: nowNew,
        referrer: (input.referrer ?? '').slice(0, 512),
        pendingRedirect: null,
      };
      broadcastSseEvent('new_session', {
        sessionId: id,
        session: buildSessionPayload(newSessionRow, nowNew),
        ts: nowNew,
      });

      return {
        ok: true,
        sessionId: id,
        resumed: false,
        pusherKey: '',
        pusherCluster: 'ap2',
        visitorChannel: visitorChannel(id),
      };
    }),

  /**
   * checkRedirect — يتحقق الزائر من وجود redirect معلق
   * يستخدمه visitor-tracker.js بدلاً من Pusher
   */
  checkRedirect: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      const id = sanitizeSessionId(input.sessionId);
      if (!id) return { ok: false, pendingRedirect: null };
      const session = await getVisitorSession(id);
      if (!session) return { ok: false, pendingRedirect: null };
      const pending = session.pendingRedirect;
      // مسح pendingRedirect بعد أول استلام ناجح لمنع التوجيه المتكرر
      if (pending) {
        await updateVisitorSession(id, { pendingRedirect: null });
      }
      return { ok: true, pendingRedirect: pending };
    }),

  /**
   * ping — يعادل ping.php
   * يحدّث lastSeen والبيانات للجلسة الموجودة
   */
  ping: publicProcedure
    .input(z.object({
      sessionId: z.string(),
      currentPage: z.string().optional(),
      formData: formDataSchema,
    }))
    .mutation(async ({ input, ctx }) => {
      const id = sanitizeSessionId(input.sessionId);
      if (!id) return { ok: false, error: 'invalid_session' };

      const session = await getVisitorSession(id);
      if (!session) return { ok: false, error: 'unknown_session' };

      const ip = (ctx.req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
        || (ctx.req as unknown as { ip?: string }).ip
        || '0.0.0.0';
      const userAgent = (ctx.req.headers['user-agent'] as string ?? '').slice(0, 400);

      const oldForm = session.formData ?? {};
      const incomingForm = sanitizeFormData(input.formData);
      const mergedForm = mergeFormData(oldForm, incomingForm);
      const formChanged = JSON.stringify(oldForm) !== JSON.stringify(mergedForm);
      const now = Math.floor(Date.now() / 1000);
      const currentPage = input.currentPage ?? session.currentPage;
      const pageChanged = currentPage !== session.currentPage;

      await updateVisitorSession(id, {
        lastSeen: now,
        currentPage,
        formData: mergedForm,
        formUpdatedAt: formChanged ? now : session.formUpdatedAt,
        ip,
        userAgent,
      });

      // بث SSE دائماً (حتى لو لم تتغير البيانات) لتحديث lastSeen وحالة الاتصال
      const updatedRow: SessionRow = {
        ...session,
        lastSeen: now,
        currentPage,
        formData: mergedForm,
        formUpdatedAt: formChanged ? now : session.formUpdatedAt,
        ip,
        userAgent,
      };
      broadcastSseEvent('session_updated', {
        sessionId: id,
        formChanged,
        pageChanged,
        session: buildSessionPayload(updatedRow, now),
        ts: now,
      });

      return { ok: true };
    }),
});
