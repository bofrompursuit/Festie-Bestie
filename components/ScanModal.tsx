"use client";
type Props = { status: string; details: string };

export function ScanModal({ status, details }: Props) {
  return (
    <div className="scan-modal active" role="dialog" aria-modal="true" aria-live="polite" aria-label="Importing lineup">
      <div className="scan-content">
        <div className="scan-animation">
          <div className="scan-line" />
          <span className="scan-icon" aria-hidden>🎟️</span>
        </div>
        <h3 id="scan-status">{status}</h3>
        <p id="scan-details">{details}</p>
      </div>
    </div>
  );
}
