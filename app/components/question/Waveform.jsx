// Decorative sound wave shown on the TV during a blindtest.
const BARS = Array.from({ length: 57 }, (_, i) => {
  const half = 12 + Math.round(Math.abs(Math.sin(i * 1.7) * Math.sin(i * 0.31 + 1)) * 70);
  const x = 10 + i * 14;
  return `M${x} ${95 - half}V${95 + half}`;
}).join("");

export default function Waveform({ playing }) {
  return (
    <div className={`waveform ${playing ? "" : "still"}`} aria-hidden="true">
      {[0, 1].map((layer) => (
        <svg key={layer} viewBox="0 0 800 190" preserveAspectRatio="none">
          <path d={BARS} />
        </svg>
      ))}
    </div>
  );
}
