import { memo } from "react";

/** Deterministic star field: the same quiet sky on every visit, generated once, never animated. */
function makeStars(count: number) {
  let seed = 20260307;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => {
    const depth = rand();
    return {
      x: rand() * 1000,
      // Denser toward the top of the sky, thinning toward the horizon.
      y: Math.pow(rand(), 1.5) * 600,
      r: depth > 0.94 ? 1.5 : depth > 0.7 ? 1 : 0.65,
      o: 0.3 + rand() * 0.7,
      warm: rand() > 0.82,
    };
  });
}

const STARS = makeStars(170);

/**
 * The living sky behind every screen: gradient sky, stars, a soft moon as the light source,
 * a glow on the horizon and a low line of dunes. All layers are static; only colour tokens change.
 */
export const Atmosphere = memo(function Atmosphere() {
  return (
    <div className="atmosphere" aria-hidden="true">
      <svg className="sky-stars" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice">
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.warm ? "#f6e6c8" : "#e4ebfb"} opacity={s.o} />
        ))}
      </svg>
      <div className="sky-moon" />
      <div className="sky-horizon" />
      <svg className="sky-dunes" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <path
          className="dune dune-far"
          d="M0 118 C 220 64 430 150 720 108 S 1190 52 1440 122 V220 H0 Z"
        />
        <path
          className="dune-rim"
          d="M0 118 C 220 64 430 150 720 108 S 1190 52 1440 122"
          fill="none"
        />
        <path
          className="dune dune-mid"
          d="M0 164 C 300 112 540 192 860 142 S 1270 132 1440 172 V220 H0 Z"
        />
        <path
          className="dune dune-near"
          d="M0 198 C 260 164 610 216 940 182 S 1310 192 1440 202 V220 H0 Z"
        />
      </svg>
    </div>
  );
});
