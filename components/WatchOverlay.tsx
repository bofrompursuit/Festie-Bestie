"use client";
type Props = { title: string; body: string; onClose: () => void };

export function WatchOverlay({ title, body, onClose }: Props) {
  return (
    <div className="watch-overlay active" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="watch-device" onClick={(e) => e.stopPropagation()}>
        <div className="watch-screen">
          <div className="watch-header">
            <span>{new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
            <span style={{ color: "#4cd964" }}>FESTIE BESTIE</span>
          </div>
          <div className="watch-content">
            <h4>{title}</h4>
            <p>{body}</p>
          </div>
          <button className="watch-btn" onClick={onClose}>DISMISS</button>
        </div>
        <div className="watch-crown" />
        <div className="watch-button" />
      </div>
    </div>
  );
}
