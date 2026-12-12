import { useEffect, useState } from "react";

/** Current minute of the day, refreshed every 30 seconds. */
export function useNowMinutes(): number {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const refresh = () => setNow(read());
    const id = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
