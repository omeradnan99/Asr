export function Privacy({ onClose }: { onClose: () => void }) {
  return (
    <div className="screen">
      <button className="back" onClick={onClose}>← Plan</button>
      <h1 className="title">Privacy</h1>
      <div style={{ display: "grid", gap: 18, marginTop: 24, maxWidth: "46ch" }}>
        <p>Asr keeps everything on your device. Your commitments and settings are stored in this browser's local storage and nowhere else.</p>
        <p>There are no accounts, no servers that receive your schedule, no analytics, no tracking and no location or health access. After the first load, Asr works without a connection.</p>
        <p>Asr is not a prayer tracker, a worship tracker or a medical tool. Unallocated time is potential personal time. How you use it is yours.</p>
        <p>You can erase everything at any time with Reset local data in Plan.</p>
      </div>
    </div>
  );
}
