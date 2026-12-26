"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export type Tier = "free" | "vip" | "mod" | "official" | "artist";

/** Membership tier from profiles.tier (server-controlled; users can't self-upgrade). Demo/offline => free. */
export function useTier(userId: string | null): Tier {
  const [tier, setTier] = useState<Tier>("free");
  useEffect(() => {
    if (!supabase || !userId) return;
    supabase.from("profiles").select("tier").eq("id", userId).maybeSingle()
      .then(({ data }) => data?.tier && setTier(data.tier as Tier));
  }, [userId]);
  return tier;
}

export const VIP_CHECKOUT_URL = process.env.NEXT_PUBLIC_VIP_CHECKOUT_URL || "";
