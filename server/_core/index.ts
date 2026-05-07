import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import path from "path";
import fs from "fs";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { setupVite } from "./vite";
import { registerSseClient, removeSseClient, registerVisitorSseClient, removeVisitorSseClient } from "../sseHub";
import { ENV } from "./env";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);

  // SSE endpoint للتحديث الفوري للوحة التحكم
  app.get("/api/admin-events", (req, res) => {
    // التحقق من صلاحية المشرف عبر headers
    const user = req.headers['x-admin-user'] as string;
    const pass = req.headers['x-admin-pass'] as string;
    if (!user || !pass || user !== ENV.adminUser || pass !== ENV.adminPass) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }

    // إعداد SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    // إرسال ping أولي
    res.write('event: connected\ndata: {"ok":true}\n\n');

    const client = registerSseClient(res);

    // تنظيف عند قطع الاتصال
    req.on('close', () => removeSseClient(client));
    req.on('error', () => removeSseClient(client));
  });

  // SSE endpoint للزوار - يستقبل أوامر redirect فوراً
  app.get("/api/visitor-events", (req, res) => {
    const sid = (req.query.sid as string || '').toLowerCase().replace(/[^a-f0-9]/g, '');
    if (!sid) {
      res.status(400).json({ error: 'session_required' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write('event: connected\ndata: {"ok":true}\n\n');
    const client = registerVisitorSseClient(res, sid);
    req.on('close', () => removeVisitorSseClient(client));
    req.on('error', () => removeVisitorSseClient(client));
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  const isDev = process.env.NODE_ENV === "development";

  if (isDev) {
    // في development: Vite يتولى كل شيء بما في ذلك React Router
    await setupVite(app, server);
  } else {
    // في production: خدمة ملفات React المبنية
    const distDir = path.resolve(import.meta.dirname, "public");

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }

    // كل المسارات تعود لـ React index.html (SPA routing)
    // wouter في React يتعامل مع / و /admin وغيرها
    app.use("*", (_req, res) => {
      const indexHtml = path.resolve(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Application not built.");
      }
    });
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
