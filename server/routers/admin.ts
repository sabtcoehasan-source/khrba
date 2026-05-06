import { z } from "zod";
import { adminProcedure, router } from "../_core/trpc";
import { getAllVisitorSessions, getVisitorSession, updateVisitorSession } from "../db";

const PRESENCE_TTL = 45; // seconds

export const adminRouter = router({
  /**
   * getSessions — يعادل admin_sessions.php
   * يعيد قائمة جميع جلسات الزوار مع حالة الاتصال
   */
  getSessions: adminProcedure
    .query(async () => {
      const sessions = await getAllVisitorSessions();
      const now = Math.floor(Date.now() / 1000);

      const rows = sessions.map(r => ({
        id: r.id,
        createdAt: r.createdAt,
        lastSeen: r.lastSeen,
        online: (now - r.lastSeen) <= PRESENCE_TTL,
        ip: r.ip,
        countryCode: r.countryCode,
        countryName: r.countryName,
        currentPage: r.currentPage,
        formData: r.formData,
        formUpdatedAt: r.formUpdatedAt,
        userAgent: r.userAgent,
        referrer: r.referrer,
      }));

      // ترتيب: آخر نشاط حقيقي أولاً
      rows.sort((a, b) => {
        const aRank = Math.max(a.formUpdatedAt, a.createdAt, a.lastSeen);
        const bRank = Math.max(b.formUpdatedAt, b.createdAt, b.lastSeen);
        if (aRank !== bRank) return bRank - aRank;
        return b.lastSeen - a.lastSeen;
      });

      const onlineCount = rows.filter(r => r.online).length;

      return {
        ok: true,
        meta: {
          serverTime: now,
          sessionCount: rows.length,
          onlineCount,
          presenceTtlSeconds: PRESENCE_TTL,
          pusherConfigured: false,
          apiVersion: '2',
        },
        pusherKey: '',
        pusherCluster: 'ap2',
        adminChannel: 'sec-admin-dashboard',
        presenceTtlSeconds: PRESENCE_TTL,
        sessions: rows,
      };
    }),

  /**
   * redirect — يعادل admin_redirect.php
   * يرسل أمر توجيه لزائر معين
   */
  redirect: adminProcedure
    .input(z.object({
      sessionId: z.string(),
      route: z.string(),
    }))
    .mutation(async ({ input }) => {
      const sid = input.sessionId.toLowerCase().replace(/[^a-f0-9]/g, '');
      if (!sid) return { ok: false, error: 'session_required' };

      const route = input.route.replace(/^[#/]+/, '').trim();
      if (!route || route.length > 240 || /[<>"'\x00-\x1F]/.test(route)) {
        return { ok: false, error: 'invalid_route' };
      }

      const session = await getVisitorSession(sid);
      if (!session) return { ok: false, error: 'unknown_session' };

      const now = Math.floor(Date.now() / 1000);
      await updateVisitorSession(sid, {
        pendingRedirect: { route, issuedAt: now },
        currentPage: `redirect_pending:${route}`,
      });

      return { ok: true };
    }),

  /**
   * checkRedirect — يتحقق الزائر إذا كان هناك أمر توجيه معلق
   * يستخدمه visitor-tracker.js بدلاً من Pusher
   */
  checkRedirect: adminProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      const sid = input.sessionId.toLowerCase().replace(/[^a-f0-9]/g, '');
      if (!sid) return { ok: false, pendingRedirect: null };
      const session = await getVisitorSession(sid);
      if (!session) return { ok: false, pendingRedirect: null };
      return { ok: true, pendingRedirect: session.pendingRedirect };
    }),
});
