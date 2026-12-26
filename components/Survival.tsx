"use client";
import { usePersistentState } from "@/lib/storage";

const PACKING = ["Water Bottle (Empty)", "Sunscreen", "Power Bank", "Earplugs"];

export function Survival() {
  const [checked, setChecked] = usePersistentState<string[]>("fb:packing", []);
  const toggle = (item: string) =>
    setChecked((c) => (c.includes(item) ? c.filter((i) => i !== item) : [...c, item]));
  return (
    <section id="survival" className="section">
      <div className="section-header">
        <h2>SURVIVAL GUIDE</h2>
        <span className="offline-badge">✅ AVAILABLE OFFLINE</span>
      </div>
      <div className="survival-grid">
        <div className="survival-card">
          <h3>🎒 Packing List</h3>
          <ul>
            {PACKING.map((item) => (
              <li key={item}>
                <label>
                  <input type="checkbox" checked={checked.includes(item)} onChange={() => toggle(item)} /> {item}
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="survival-card">
          <h3>💧 Water Stations</h3>
          <p>Free refills at:<br />• Main Stage Left<br />• Entrance B<br />• Food Court Zone</p>
        </div>
        <div className="survival-card">
          <h3>🔐 Locker Info</h3>
          <p><strong>Code:</strong> 4492 (Example)<br />Location: Near Medical Tent</p>
        </div>
      </div>
    </section>
  );
}
