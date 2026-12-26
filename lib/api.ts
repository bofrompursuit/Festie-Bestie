"use client";
/** Festie Bestie backend: Cloudflare Pages Functions + D1 at /api/v1 (same origin, free tier). */
const BASE = process.env.NEXT_PUBLIC_API_BASE || "/api/v1";
const TOKEN_KEY = "fb:token";

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export const getToken = () => (typeof localStorage === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const userIdFromToken = (t: string | null) => (t ? t.split(".")[0] : null);

export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers["content-type"] = "application/json";
  const token = getToken();
  if (init.auth !== false && token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

/** Create (or reuse) this device's anonymous account. */
export async function ensureSession(): Promise<string> {
  const existing = getToken();
  if (existing) {
    try {
      await api("me");
      return userIdFromToken(existing)!;
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
      localStorage.removeItem(TOKEN_KEY);
    }
  }
  const { userId, token } = await api<{ userId: string; token: string }>("session", { method: "POST", body: {}, auth: false });
  localStorage.setItem(TOKEN_KEY, token);
  return userId;
}
