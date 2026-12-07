import { useEffect, useState } from "react";

/** Current minute of the day, refreshed every 30 seconds. */
export function useNowMinutes(): number {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = window.setInterval(() => setNow(read()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
