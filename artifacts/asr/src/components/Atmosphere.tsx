import { memo } from "react";

/** Static charcoal backdrop, independent of the clock and prayer times. */
export const Atmosphere = memo(function Atmosphere() {
  return <div className="atmosphere" aria-hidden="true" />;
});
