export function Privacy({ onClose }: { onClose: () => void }) {
  return (
    <div className="screen privacy-stage">
      <div className="glass-card privacy-card">
        <button className="back-pill" onClick={onClose}>← Back</button>
        <h1 className="title compact-title" style={{ marginTop: 12 }}>Privacy</h1>
        <div className="privacy-copy">
          <p>Asr keeps everything on your device. Your commitments and settings are stored in this browser's local storage and nowhere else.</p>
          <p>There are no accounts, no servers that receive your schedule, no analytics, no tracking and no location or health access. After the first load, Asr works without a connection.</p>
          <p>Asr is not a prayer tracker, a worship tracker or a medical tool. Unallocated time is potential personal time. How you use it is yours.</p>
          <p>You can erase everything at any time with Reset in Plan.</p>
        </div>
      </div>
    </div>
  );
}
