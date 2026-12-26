"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ensureSession } from "./api";
import { usePersistentState } from "./storage";
import { SEED_ARTISTS } from "./seed";
import type { Artist } from "./types";

type ArtistRow = { id: string; name: string; genre: string; image: string; stage: string | null; start_time: string | null; end_time: string | null };
const fromRow = (r: ArtistRow): Artist => ({
  id: r.id, name: r.name, genre: r.genre, image: r.image,
  stage: r.stage ?? undefined, start: r.start_time ?? undefined, end: r.end_time ?? undefined,
});

/** Warm the server photo cache (Nimble search -> photo, Wikipedia fallback) for newly imported artists, 3 at a time. */
async function warmPhotos(names: string[]) {
  const queue = [...new Set(names)];
  const worker = async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      await fetch(`/api/img?kind=artist&q=${encodeURIComponent(n)}`, { redirect: "manual" }).catch(() => {});
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

/** Anonymous device account on the Cloudflare backend. userId is null while connecting or offline. */
export function useSession() {
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    ensureSession().then(setUserId, (e: Error) => setError(e.message));
  }, []);
  return { userId, error };
}

/** Lineup: cached locally, refreshed from the server. Local-only imports (offline) are kept. */
export function useLineup(userId: string | null) {
  const [artists, setArtists] = usePersistentState<Artist[]>("fb:artists", SEED_ARTISTS);

  useEffect(() => {
    if (!userId) return;
    api<ArtistRow[]>("artists", { auth: false }).then((rows) => {
      const remote = rows.map(fromRow);
      const ids = new Set(remote.map((a) => a.id));
      setArtists((local) => [...local.filter((a) => a.id.startsWith("local-") && !ids.has(a.id)), ...remote]);
    }, (e) => console.warn("[lineup]", e.message));
  }, [userId, setArtists]);

  const addArtists = useCallback(async (list: Omit<Artist, "id">[]) => {
    const withIds: Artist[] = list.map((a) => ({ ...a, id: `${userId ? "" : "local-"}${crypto.randomUUID()}` }));
    setArtists((cur) => [...withIds, ...cur]);
    void warmPhotos(withIds.map((a) => a.name));
    if (userId) api("artists", { method: "POST", body: { artists: withIds } }).catch((e) => console.warn("[lineup] save", e.message));
    return withIds;
  }, [userId, setArtists]);

  return { artists, addArtists };
}

/** Favorites: local-first, merged + synced to the server when signed in. */
export function useFavorites(userId: string | null) {
  const [favorites, setFavorites, loaded] = usePersistentState<string[]>("fb:favorites", []);

  useEffect(() => {
    if (!userId || !loaded) return;
    api<string[]>("favorites").then(async (remote) => {
      const localOnly = favorites.filter((id) => !remote.includes(id) && !id.startsWith("local-"));
      setFavorites((local) => Array.from(new Set([...local, ...remote])));
      if (localOnly.length) await api("favorites", { method: "POST", body: { ids: localOnly } });
    }).catch((e) => console.warn("[favorites]", e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per session after local load
  }, [userId, loaded]);

  const toggle = useCallback((id: string) => {
    const adding = !favorites.includes(id);
    setFavorites(adding ? [...favorites, id] : favorites.filter((x) => x !== id));
    if (!userId || id.startsWith("local-")) return;
    api(`favorites/${encodeURIComponent(id)}`, { method: adding ? "PUT" : "DELETE" }).catch((e) => console.warn("[favorites] sync", e.message));
  }, [favorites, userId, setFavorites]);

  return { favorites, toggle };
}
