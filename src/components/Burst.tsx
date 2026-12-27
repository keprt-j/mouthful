const COUNT = 96;

/** A voice drawn as fine lines around a point, with a few in the waveform colours. */
export function Burst() {
  return (
    <svg className="burst" viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: COUNT }, (_, i) => {
        const angle = (i / COUNT) * Math.PI * 2;
        const loud = 0.5 + 0.28 * Math.sin(i * 0.7) + 0.22 * Math.sin(i * 1.9 + 1);
        const end = 34 + loud * 62;
        const at = (r: number) => [(Math.cos(angle) * r).toFixed(2), (Math.sin(angle) * r).toFixed(2)];
        const [x1, y1] = at(7);
        const [x2, y2] = at(end);
        const tone = i % 31 === 14 ? "is-lip" : i % 37 === 20 ? "is-lamp" : undefined;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={tone} />;
      })}
    </svg>
  );
}
