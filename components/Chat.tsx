"use client";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/types";

type Props = { messages: ChatMessage[]; onSend: (text: string) => void; memberCount: number };

export function Chat({ messages, onSend, memberCount }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [messages, open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onSend(t.slice(0, 500));
    setText("");
  };

  return (
    <div className={`chat-widget ${open ? "" : "collapsed"}`}>
      <button className="chat-header" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>💬 SQUAD CHAT ({memberCount})</span>
        <span className="toggle-icon">{open ? "▼" : "▲"}</span>
      </button>
      <div className="chat-body">
        <div className="chat-messages" ref={body}>
          {messages.map((m) => (
            <div key={m.id} className={`message ${m.mine ? "sent" : "received"}`}>
              <span className="sender">{m.mine ? "You" : m.sender}</span>
              <p>{m.text}</p>
            </div>
          ))}
        </div>
        <form className="chat-input-area" onSubmit={submit}>
          <input type="text" placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" maxLength={500} />
          <button type="submit" aria-label="Send">➤</button>
        </form>
      </div>
    </div>
  );
}
