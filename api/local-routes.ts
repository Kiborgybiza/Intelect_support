import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { PRIORITIES, type Profile, type RankedOffer, type User } from "@contracts/shopping";
import { demoOffers } from "./demo-data";
import { rankOffers, searchShopping } from "./domain";
import {
  addHistory, clearHistory, createSession, createUser, deleteProfile, deleteSession,
  findUserByEmail, getProfile, listFavorites, listHistory, listNotifications,
  markNotificationsRead, publicUser, removeFavorite, saveFavorite, setFavoriteNotification,
  simulatePriceChange, updateProfile, userForToken, verifyPassword,
} from "./store";

type Env = { Variables: { user: User } };
export const localRoutes = new Hono<Env>();
const sessionCookie = "smart_session";
const attempts = new Map<string, { count: number; resetAt: number }>();

function limited(key: string) {
  const now = Date.now();
  const record = attempts.get(key);
  if (!record || record.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  record.count += 1;
  return record.count > 8;
}

function issueSession(c: Parameters<typeof setCookie>[0], userId: string) {
  const session = createSession(userId);
  setCookie(c, sessionCookie, session.token, {
    httpOnly: true, sameSite: "Lax", path: "/", maxAge: 7 * 24 * 60 * 60,
    secure: process.env.COOKIE_SECURE === "true",
  });
}

const requireAuth = async (c: import("hono").Context<Env>, next: import("hono").Next) => {
  const user = userForToken(getCookie(c, sessionCookie));
  if (!user) return c.json({ error: "Требуется вход в профиль" }, 401);
  c.set("user", user);
  await next();
};

for (const route of ["/profile", "/favorites", "/favorites/*", "/notifications", "/notifications/*", "/history", "/history/*"]) {
  localRoutes.use(route, requireAuth);
}

localRoutes.get("/health", (c) => c.json({ status: "ok", service: "smart-shopping", demo: true, database: "sqlite" }));
localRoutes.get("/meta", (c) => c.json({ name: "Умный Шопинг", version: "1.0.0", demo: true, priorities: PRIORITIES }));

const credentials = z.object({
  email: z.string().trim().email("Введите корректный email").max(160),
  password: z.string().min(8, "Пароль должен содержать не менее 8 символов").max(128),
  name: z.string().trim().min(2, "Введите имя").max(80).optional(),
});

localRoutes.post("/auth/register", async (c) => {
  const parsed = credentials.required({ name: true }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Проверьте поля" }, 400);
  if (findUserByEmail(parsed.data.email)) return c.json({ error: "Профиль с таким email уже существует" }, 409);
  const user = createUser(parsed.data.email, parsed.data.name, parsed.data.password);
  issueSession(c, user.id);
  return c.json({ user, profile: getProfile(user.id) }, 201);
});

localRoutes.post("/auth/login", async (c) => {
  const parsed = credentials.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Проверьте поля" }, 400);
  const key = `${c.req.header("x-forwarded-for") ?? "local"}:${parsed.data.email.toLowerCase()}`;
  if (limited(key)) return c.json({ error: "Слишком много попыток. Повторите через 15 минут." }, 429);
  const row = findUserByEmail(parsed.data.email);
  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return c.json({ error: "Неверный email или пароль" }, 401);
  }
  attempts.delete(key);
  issueSession(c, row.id);
  return c.json({ user: publicUser(row), profile: getProfile(row.id) });
});

localRoutes.post("/auth/logout", (c) => {
  deleteSession(getCookie(c, sessionCookie));
  deleteCookie(c, sessionCookie, { path: "/" });
  return c.json({ ok: true });
});

localRoutes.get("/auth/me", (c) => {
  const user = userForToken(getCookie(c, sessionCookie));
  return c.json({ user: user ?? null, profile: user ? getProfile(user.id) : null });
});

const searchSchema = z.object({
  query: z.string().trim().min(2).max(500), region: z.string().trim().min(2).max(80).default("Екатеринбург"),
  priorities: z.array(z.enum(PRIORITIES)).max(5).default([]), budget: z.number().int().positive().nullable().optional(),
  simulateSourceError: z.boolean().optional(),
});

localRoutes.post("/search", async (c) => {
  const parsed = searchSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Опишите товар и укажите регион" }, 400);
  const result = searchShopping(parsed.data);
  const user = userForToken(getCookie(c, sessionCookie));
  if (user) addHistory(user.id, parsed.data.query);
  return c.json(result);
});

const profileSchema = z.object({
  region: z.string().trim().min(2).max(80), budget: z.number().int().positive().max(100000000).nullable(),
  priorities: z.array(z.enum(PRIORITIES)).max(5), notifyThreshold: z.number().int().min(0).max(1000000),
  notifyFrequency: z.enum(["instant", "daily", "weekly"]),
});
localRoutes.get("/profile", (c) => c.json({ profile: getProfile(c.get("user").id) }));
localRoutes.put("/profile", async (c) => {
  const parsed = profileSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Проверьте настройки профиля" }, 400);
  return c.json({ profile: updateProfile(c.get("user").id, parsed.data as Profile) });
});
localRoutes.delete("/profile", (c) => {
  deleteProfile(c.get("user").id);
  deleteCookie(c, sessionCookie, { path: "/" });
  return c.json({ ok: true });
});

localRoutes.get("/favorites", (c) => c.json({ favorites: listFavorites(c.get("user").id) }));
localRoutes.post("/favorites", async (c) => {
  const parsed = z.object({ offerId: z.string().max(100) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Некорректное предложение" }, 400);
  const base = demoOffers.find((offer) => offer.id === parsed.data.offerId);
  if (!base) return c.json({ error: "Предложение не найдено" }, 404);
  const offer = rankOffers([{ ...base, region: getProfile(c.get("user").id).region }], ["price"])[0] as RankedOffer;
  saveFavorite(c.get("user").id, offer);
  return c.json({ favorites: listFavorites(c.get("user").id) }, 201);
});
localRoutes.patch("/favorites/:id", async (c) => {
  const parsed = z.object({ notifyEnabled: z.boolean() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Некорректная настройка" }, 400);
  setFavoriteNotification(c.get("user").id, c.req.param("id"), parsed.data.notifyEnabled);
  return c.json({ favorites: listFavorites(c.get("user").id) });
});
localRoutes.delete("/favorites/:id", (c) => {
  removeFavorite(c.get("user").id, c.req.param("id"));
  return c.json({ favorites: listFavorites(c.get("user").id) });
});
localRoutes.post("/favorites/:id/simulate-price-change", (c) => {
  const result = simulatePriceChange(c.get("user").id, c.req.param("id"));
  if (!result) return c.json({ error: "Товар не найден в избранном" }, 404);
  return c.json(result);
});

localRoutes.get("/notifications", (c) => c.json({ notifications: listNotifications(c.get("user").id) }));
localRoutes.post("/notifications/read", (c) => {
  markNotificationsRead(c.get("user").id);
  return c.json({ notifications: listNotifications(c.get("user").id) });
});
localRoutes.get("/history", (c) => c.json({ history: listHistory(c.get("user").id) }));
localRoutes.delete("/history", (c) => {
  clearHistory(c.get("user").id);
  return c.json({ history: [] });
});
