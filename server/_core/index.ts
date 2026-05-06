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

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  const isDev = process.env.NODE_ENV === "development";

  // مسار client/public يحتوي على main.html وadmin/index.html وvisitor-tracker.js
  // في dev: يكون في client/public بجانب الكود
  // في production: يُنسخ بواسطة Vite إلى dist/public (لأن publicDir = client/public في vite.config)
  const clientPublicDir = isDev
    ? path.resolve(import.meta.dirname, "../..", "client", "public")
    : path.resolve(import.meta.dirname, "public");

  // خدمة الملفات الثابتة (صور، JS، CSS من client/public)
  if (fs.existsSync(clientPublicDir)) {
    app.use(express.static(clientPublicDir));
  }

  // الصفحة الرئيسية → main.html
  app.get("/", (_req, res) => {
    const mainHtml = path.resolve(clientPublicDir, "main.html");
    if (fs.existsSync(mainHtml)) {
      res.sendFile(mainHtml);
    } else {
      res.status(404).send("main.html not found");
    }
  });

  // لوحة التحكم الإدارية
  app.get(["/admin", "/admin/"], (_req, res) => {
    const adminHtml = path.resolve(clientPublicDir, "admin", "index.html");
    if (fs.existsSync(adminHtml)) {
      res.sendFile(adminHtml);
    } else {
      res.status(404).send("admin/index.html not found");
    }
  });

  if (isDev) {
    await setupVite(app, server);
  } else {
    // في production: أي مسار غير معروف يعود لـ main.html
    app.use("*", (_req, res) => {
      const mainHtml = path.resolve(clientPublicDir, "main.html");
      if (fs.existsSync(mainHtml)) {
        res.sendFile(mainHtml);
      } else {
        res.status(404).send("Page not found");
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
