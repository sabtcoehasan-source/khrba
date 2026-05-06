import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import path from "path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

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
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // خدمة الصفحات الثابتة الأصلية (HTML) من client/public
  const publicDir = path.resolve(import.meta.dirname, "../..", "client", "public");
  app.use(express.static(publicDir));

  // الصفحة الرئيسية → main.html (تُسجَّل قبل Vite/serveStatic لأولوية أعلى)
  app.get("/", (_req, res) => {
    res.sendFile(path.resolve(publicDir, "main.html"));
  });

  // لوحة التحكم الإدارية
  app.get("/admin", (_req, res) => {
    res.sendFile(path.resolve(publicDir, "admin", "index.html"));
  });
  app.get("/admin/", (_req, res) => {
    res.sendFile(path.resolve(publicDir, "admin", "index.html"));
  });

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    // في الإنتاج: نخدم ملفات React المبنية لكن نستثني المسارات الأصلية
    const distPath = path.resolve(import.meta.dirname, "public");
    const fs = await import("fs");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }
    // Fallback: أي مسار غير معروف يعود لـ main.html (صفحة الفواتير)
    app.use("*", (_req, res) => {
      res.sendFile(path.resolve(publicDir, "main.html"));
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
