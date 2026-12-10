import { memo } from "react";

/**
 * Full-screen daily gradient backdrop.
 * Shifts smoothly from warm vanilla white in the morning to soft charcoal at night
 * via CSS variables updated from the device's local clock.
 */
export const Atmosphere = memo(function Atmosphere() {
  return <div className="atmosphere" aria-hidden="true" />;
});
