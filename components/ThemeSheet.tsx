"use client";
import { Check, Crown, Lock, X } from "lucide-react";
import { THEMES, isVipTier, type Theme } from "@/lib/themes";
import { VIP_CHECKOUT_URL, type Tier } from "@/lib/tier";
import { useToast } from "./Toast";

type Props = { current: string; tier: Tier; onPick: (id: string) => void; onClose: () => void };

function Preview({ t }: { t: Theme }) {
  const { bg, surface, border, accent, accent2, muted } = t.c;
  return (
    <div className="theme-preview" style={{ background: bg, borderColor: border }} aria-hidden>
      <div className="tp-bar" style={{ borderColor: border }}>
        <span style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }} className="tp-logo" />
        <span className="tp-line" style={{ background: border }} />
      </div>
      <div className="tp-card" style={{ background: surface, borderColor: border }}>
        <span className="tp-dot" style={{ background: accent }} />
        <span className="tp-line tp-accent" style={{ background: accent }} />
        <span className="tp-line" style={{ background: muted }} />
      </div>
      <div className="tp-tabs" style={{ borderColor: border }}>
        {[accent, muted, muted, muted, muted].map((c, i) => <span key={i} style={{ background: c }} />)}
      </div>
    </div>
  );
}

export function ThemeSheet({ current, tier, onPick, onClose }: Props) {
  const toast = useToast();
  const vip = isVipTier(tier);
  const pick = (t: Theme) => {
    if (t.free || vip) {
      onPick(t.id);
      return toast(`${t.emoji} ${t.name} theme on`);
    }
    if (VIP_CHECKOUT_URL) window.open(VIP_CHECKOUT_URL, "_blank", "noopener");
    else toast(`🔒 ${t.name} is a VIP theme. VIP membership is coming soon!`, 5000);
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="theme-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <h3 id="theme-title">Choose Your Theme</h3>
            <p>{vip ? "VIP unlocked: every theme is yours." : "2 free themes. The rest unlock with VIP."}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="theme-grid">
          {THEMES.map((t) => {
            const locked = !t.free && !vip;
            const on = t.id === current;
            return (
              <button key={t.id} className={`theme-card ${on ? "on" : ""} ${locked ? "locked" : ""}`} onClick={() => pick(t)} aria-pressed={on}
                style={{ ["--tc" as string]: t.c.accent }}>
                <Preview t={t} />
                <span className="theme-badge">{on ? <Check size={16} /> : locked ? <Lock size={14} /> : t.free ? "FREE" : null}</span>
                <strong>{t.emoji} {t.name}</strong>
                <small>{t.blurb}</small>
              </button>
            );
          })}
        </div>
        {!vip && (
          <div className="vip-banner">
            <Crown size={18} />
            <div>
              <strong>Themes unlock with VIP membership.</strong>
              <span>Available to VIP, Mod, Official, and Artist accounts.</span>
            </div>
            {VIP_CHECKOUT_URL && <a className="cta-btn small" href={VIP_CHECKOUT_URL} target="_blank" rel="noopener">Go VIP</a>}
          </div>
        )}
      </div>
    </div>
  );
}
