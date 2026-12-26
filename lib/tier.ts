"use client";
import { useEffect, useState } from "react";
import { api } from "./api";

export type Tier = "free" | "vip" | "mod" | "official" | "artist";

/** Membership tier (server-controlled; there is no API to self-upgrade). Offline => free. */
export function useTier(userId: string | null): Tier {
  const [tier, setTier] = useState<Tier>("free");
  useEffect(() => {
    if (!userId) return;
    api<{ tier: Tier }>("me").then((u) => setTier(u.tier), () => {});
  }, [userId]);
  return tier;
}

export const VIP_CHECKOUT_URL = process.env.NEXT_PUBLIC_VIP_CHECKOUT_URL || "";
