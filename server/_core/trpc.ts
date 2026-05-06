import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { ENV } from "./env";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

/** التحقق من Basic Auth headers للوحة الإدارة */
function checkAdminHeaders(req: TrpcContext['req']): boolean {
  // التحقق من Manus OAuth (admin role)
  // أو من X-Admin-User / X-Admin-Pass headers
  const adminUser = req.headers['x-admin-user'] as string | undefined;
  const adminPass = req.headers['x-admin-pass'] as string | undefined;
  if (adminUser && adminPass && ENV.adminPass) {
    return adminUser === ENV.adminUser && adminPass === ENV.adminPass;
  }
  return false;
}

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    // قبول Manus admin أو Basic Auth
    const isManusAdmin = ctx.user && ctx.user.role === 'admin';
    const isBasicAuth = checkAdminHeaders(ctx.req);

    if (!isManusAdmin && !isBasicAuth) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
