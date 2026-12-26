"use client";
import { useState } from "react";
import type { Squad } from "@/lib/squad";
import { useToast } from "./Toast";

type Props = {
  demo: boolean;
  squad: Squad | null;
  name: string;
  setName: (n: string) => void;
  sharing: boolean;
  setSharing: (b: boolean) => void;
  memberCount: number;
  error: string | null;
  create: (n: string) => void;
  join: (code: string) => void;
  leave: () => void;
};

export function SquadPanel(p: Props) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const wrap = (fn: () => unknown) => async () => {
    if (!p.name.trim()) return toast("Add your name first so friends know it’s you.");
    setBusy(true);
    await fn();
    setBusy(false);
  };

  if (p.demo) {
    return <p className="squad-panel squad-note">Demo mode: friends below are simulated. Connect Supabase to share live locations with your squad.</p>;
  }

  if (!p.squad) {
    return (
      <div className="squad-panel">
        <input type="text" placeholder="Your name" value={p.name} maxLength={40} onChange={(e) => p.setName(e.target.value)} aria-label="Your name" />
        <button className="action-btn" disabled={busy} onClick={wrap(() => p.create(`${p.name.trim()}'s Squad`))}>✨ Start a squad</button>
        <span className="squad-or">or</span>
        <input type="text" placeholder="Invite code" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="Invite code" className="code-input" />
        <button className="action-btn" disabled={busy || code.length < 6} onClick={wrap(() => p.join(code))}>Join</button>
        {p.error && <p className="squad-error" role="alert">{p.error}</p>}
      </div>
    );
  }

  const invite = () => {
    const url = `${location.origin}${location.pathname}?join=${p.squad!.code}`;
    const share = navigator.share ? navigator.share({ title: "Join my Festie squad", url }) : navigator.clipboard.writeText(url).then(() => toast("Invite link copied!"));
    share.catch(() => {});
  };

  return (
    <div className="squad-panel">
      <strong>{p.squad.name}</strong>
      <span className="squad-code" title="Invite code">#{p.squad.code}</span>
      <span className="squad-online">{p.memberCount} online</span>
      <button className="action-btn" onClick={invite}>🔗 Invite</button>
      <label className="share-toggle">
        <input type="checkbox" checked={p.sharing} onChange={(e) => p.setSharing(e.target.checked)} /> Share my location
      </label>
      <button className="link-btn" onClick={p.leave}>Leave</button>
      {p.error && <p className="squad-error" role="alert">{p.error}</p>}
    </div>
  );
}
