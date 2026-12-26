"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { usePersistentState } from "./storage";
import { SEED_ARTISTS } from "./seed";
import type { Artist } from "./types";

type ArtistRow = { id: string; name: string; genre: string; image: string; stage: string | null; start_time: string | null; end_time: string | null };

const fromRow = (r: ArtistRow): Artist => ({
  id: r.id, name: r.name, genre: r.genre, image: r.image,
  stage: r.stage ?? undefined, start: r.start_time ?? undefined, end: r.end_time ?? undefined,
});
const toRow = (a: Artist, userId: string) => ({
  id: a.id, name: a.name, genre: a.genre, image: a.image,
  stage: a.stage ?? null, start_time: a.start ?? null, end_time: a.end ?? null, created_by: userId,
});

/** Anonymous Supabase session (zero-friction). null in demo mode or while offline. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    sb.auth.getSession().then(async ({ data }) => {
      if (data.session) return setSession(data.session);
      const { data: d, error: e } = await sb.auth.signInAnonymously();
      if (e) setError(e.message);
      else setSession(d.session);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return { session, userId: session?.user.id ?? null, error };
}

/** Lineup: cached locally, refreshed from Supabase when available. Local-only imports are kept. */
export function useLineup(userId: string | null) {
  const [artists, setArtists] = usePersistentState<Artist[]>("fb:artists", SEED_ARTISTS);

  useEffect(() => {
    if (!supabase || !userId) return;
    supabase.from("artists").select("id,name,genre,image,stage,start_time,end_time").order("created_at")
      .then(({ data, error }) => {
        if (error || !data) return console.warn("[lineup]", error?.message);
        const remote = (data as ArtistRow[]).map(fromRow);
        const ids = new Set(remote.map((a) => a.id));
        setArtists((local) => [...local.filter((a) => a.id.startsWith("local-") && !ids.has(a.id)), ...remote]);
      });
  }, [userId, setArtists]);

  const addArtists = useCallback(async (list: Omit<Artist, "id">[]) => {
    const withIds: Artist[] = list.map((a) => ({ ...a, id: `${userId ? "" : "local-"}${crypto.randomUUID()}` }));
    setArtists((cur) => [...withIds, ...cur]);
    if (supabase && userId) {
      const { error } = await supabase.from("artists").insert(withIds.map((a) => toRow(a, userId)));
      if (error) console.warn("[lineup] insert", error.message);
    }
    return withIds;
  }, [userId, setArtists]);

  return { artists, addArtists };
}

/** Favorites: local-first, merged + synced to Supabase when signed in. */
export function useFavorites(userId: string | null) {
  const [favorites, setFavorites, loaded] = usePersistentState<string[]>("fb:favorites", []);

  useEffect(() => {
    if (!supabase || !userId || !loaded) return;
    const sb = supabase;
    sb.from("favorites").select("artist_id").then(async ({ data, error }) => {
      if (error || !data) return console.warn("[favorites]", error?.message);
      const remote = data.map((r) => r.artist_id as string);
      let localOnly: string[] = [];
      setFavorites((local) => {
        localOnly = local.filter((id) => !remote.includes(id) && !id.startsWith("local-"));
        return Array.from(new Set([...local, ...remote]));
      });
      if (localOnly.length) await sb.from("favorites").upsert(localOnly.map((artist_id) => ({ user_id: userId, artist_id })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per session after local load
  }, [userId, loaded]);

  const toggle = useCallback((id: string) => {
    const adding = !favorites.includes(id);
    setFavorites(adding ? [...favorites, id] : favorites.filter((x) => x !== id));
    if (!supabase || !userId || id.startsWith("local-")) return;
    const q = adding
      ? supabase.from("favorites").upsert({ user_id: userId, artist_id: id })
      : supabase.from("favorites").delete().match({ user_id: userId, artist_id: id });
    q.then(({ error }) => error && console.warn("[favorites] sync", error.message));
  }, [favorites, userId, setFavorites]);

  return { favorites, toggle };
}
