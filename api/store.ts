import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Favorite, NotificationItem, Priority, Profile, RankedOffer, User } from "@contracts/shopping";

const dbPath = process.env.DB_PATH ?? path.resolve("data/shopping.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  password_hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  region TEXT NOT NULL, budget INTEGER, priorities TEXT NOT NULL,
  notify_threshold INTEGER NOT NULL DEFAULT 500, notify_frequency TEXT NOT NULL DEFAULT 'instant'
);
CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_id TEXT NOT NULL, product_name TEXT NOT NULL, store TEXT NOT NULL,
  previous_price REAL NOT NULL, current_price REAL NOT NULL,
  snapshot TEXT NOT NULL, notify_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY(user_id, offer_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_id TEXT, message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS history (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
`);

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function publicUser(row: { id: string; email: string; name: string }): User {
  return { id: row.id, email: row.email, name: row.name };
}

export function createUser(email: string, name: string, password: string): User {
  const user = { id: crypto.randomUUID(), email: email.toLowerCase(), name };
  db.prepare("INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)")
    .run(user.id, user.email, user.name, hashPassword(password), new Date().toISOString());
  db.prepare("INSERT INTO profiles(user_id,region,budget,priorities) VALUES(?,?,?,?)")
    .run(user.id, "Екатеринбург", null, JSON.stringify(["price"]));
  return user;
}

export function findUserByEmail(email: string) {
  return db.prepare("SELECT * FROM users WHERE email=?").get(email.toLowerCase()) as
    | { id: string; email: string; name: string; password_hash: string } | undefined;
}

export function findUserById(id: string) {
  return db.prepare("SELECT id,email,name FROM users WHERE id=?").get(id) as User | undefined;
}

export function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)").run(token, userId, expiresAt);
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  return { token, expiresAt };
}

export function userForToken(token?: string) {
  if (!token) return undefined;
  const row = db.prepare(`SELECT u.id,u.email,u.name FROM sessions s
    JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires_at>?`).get(token, Date.now()) as User | undefined;
  return row;
}

export function deleteSession(token?: string) {
  if (token) db.prepare("DELETE FROM sessions WHERE token=?").run(token);
}

export function getProfile(userId: string): Profile {
  const row = db.prepare("SELECT * FROM profiles WHERE user_id=?").get(userId) as {
    region: string; budget: number | null; priorities: string; notify_threshold: number; notify_frequency: Profile["notifyFrequency"];
  };
  return { region: row.region, budget: row.budget, priorities: JSON.parse(row.priorities) as Priority[],
    notifyThreshold: row.notify_threshold, notifyFrequency: row.notify_frequency };
}

export function updateProfile(userId: string, profile: Profile) {
  db.prepare(`INSERT INTO profiles(user_id,region,budget,priorities,notify_threshold,notify_frequency)
    VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET region=excluded.region,budget=excluded.budget,
    priorities=excluded.priorities,notify_threshold=excluded.notify_threshold,notify_frequency=excluded.notify_frequency`)
    .run(userId, profile.region, profile.budget, JSON.stringify(profile.priorities), profile.notifyThreshold, profile.notifyFrequency);
  return getProfile(userId);
}

export function listFavorites(userId: string): Favorite[] {
  const rows = db.prepare("SELECT * FROM favorites WHERE user_id=? ORDER BY updated_at DESC").all(userId) as {
    offer_id: string; product_name: string; store: string; previous_price: number; current_price: number;
    snapshot: string; notify_enabled: number; updated_at: string;
  }[];
  return rows.map((row) => ({ offerId: row.offer_id, productName: row.product_name, store: row.store,
    previousPrice: row.previous_price, currentPrice: row.current_price, currency: "RUB",
    notifyEnabled: Boolean(row.notify_enabled), updatedAt: row.updated_at, snapshot: JSON.parse(row.snapshot) as RankedOffer }));
}

export function saveFavorite(userId: string, offer: RankedOffer) {
  const timestamp = new Date().toISOString();
  db.prepare(`INSERT INTO favorites(user_id,offer_id,product_name,store,previous_price,current_price,snapshot,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,offer_id) DO UPDATE SET snapshot=excluded.snapshot`)
    .run(userId, offer.id, offer.productName, offer.store, offer.price, offer.price, JSON.stringify(offer), timestamp, timestamp);
}

export function removeFavorite(userId: string, offerId: string) {
  db.prepare("DELETE FROM favorites WHERE user_id=? AND offer_id=?").run(userId, offerId);
}

export function setFavoriteNotification(userId: string, offerId: string, enabled: boolean) {
  db.prepare("UPDATE favorites SET notify_enabled=?,updated_at=? WHERE user_id=? AND offer_id=?")
    .run(enabled ? 1 : 0, new Date().toISOString(), userId, offerId);
}

export function listNotifications(userId: string): NotificationItem[] {
  const rows = db.prepare("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50").all(userId) as {
    id: string; offer_id: string | null; message: string; is_read: number; created_at: string;
  }[];
  return rows.map((row) => ({ id: row.id, offerId: row.offer_id, message: row.message, read: Boolean(row.is_read), createdAt: row.created_at }));
}

export function markNotificationsRead(userId: string) {
  db.prepare("UPDATE notifications SET is_read=1 WHERE user_id=?").run(userId);
}

export function simulatePriceChange(userId: string, offerId: string) {
  const favorite = listFavorites(userId).find((item) => item.offerId === offerId);
  if (!favorite) return null;
  const newPrice = Math.max(1, Math.round(favorite.currentPrice * 0.93));
  const timestamp = new Date().toISOString();
  db.prepare("UPDATE favorites SET previous_price=?,current_price=?,updated_at=? WHERE user_id=? AND offer_id=?")
    .run(favorite.currentPrice, newPrice, timestamp, userId, offerId);
  const message = `Цена снизилась на ${(favorite.currentPrice - newPrice).toLocaleString("ru-RU")} ₽: ${favorite.productName} в «${favorite.store}».`;
  if (favorite.notifyEnabled && favorite.currentPrice - newPrice >= getProfile(userId).notifyThreshold) {
    db.prepare("INSERT INTO notifications(id,user_id,offer_id,message,created_at) VALUES(?,?,?,?,?)")
      .run(crypto.randomUUID(), userId, offerId, message, timestamp);
  }
  return { favorite: listFavorites(userId).find((item) => item.offerId === offerId), message };
}

export function addHistory(userId: string, query: string) {
  db.prepare("INSERT INTO history(id,user_id,query,created_at) VALUES(?,?,?,?)")
    .run(crypto.randomUUID(), userId, query, new Date().toISOString());
  db.prepare(`DELETE FROM history WHERE user_id=? AND id NOT IN
    (SELECT id FROM history WHERE user_id=? ORDER BY created_at DESC LIMIT 20)`).run(userId, userId);
}

export function listHistory(userId: string) {
  return db.prepare("SELECT id,query,created_at AS createdAt FROM history WHERE user_id=? ORDER BY created_at DESC").all(userId);
}

export function clearHistory(userId: string) {
  db.prepare("DELETE FROM history WHERE user_id=?").run(userId);
}

export function deleteProfile(userId: string) {
  db.prepare("DELETE FROM users WHERE id=?").run(userId);
}
