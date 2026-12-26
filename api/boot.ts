import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { log } from "./lib/logger";
import { handleClientLog } from "./lib/clientlog";
import { REQUEST_ID_HEADER, runWithRequestId } from "./lib/requestcontext";
import { localRoutes } from "./local-routes";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use("*", async (c, next) => {
  const requestId = crypto.randomUUID();
  if (c.req.path === "/api/log") {
    await next();
    return;
  }
  const start = Date.now();
  await runWithRequestId(requestId, async () => {
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    await next();
    c.res.headers.set(REQUEST_ID_HEADER, requestId);
    if (c.req.path.startsWith("/api/")) {
      log.info("request", { method: c.req.method, path: c.req.path, status: c.res.status, durationMs: Date.now() - start });
    }
  });
});

app.use("/api/*", async (c, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    if (origin) {
      try {
        if (new URL(origin).host !== c.req.header("host")) return c.json({ error: "Недопустимый источник запроса" }, 403);
      } catch {
        return c.json({ error: "Недопустимый источник запроса" }, 403);
      }
    }
  }
  await next();
});

for (const route of ["/api/auth/*", "/api/search", "/api/profile", "/api/favorites/*"]) {
  app.use(route, bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) }));
}
app.route("/api", localRoutes);
app.post("/api/log", bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) }), handleClientLog);
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

app.onError((err, c) => {
  log.error("unhandled request error", { method: c.req.method, path: c.req.path,
    error: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined });
  return c.json({ error: "Internal Server Error" }, 500);
});

export default app;

if (process.env.NODE_ENV === "production") {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);
  const port = Number.parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => {
    log.info(`Server running on http://0.0.0.0:${port}/`);
  });
}
