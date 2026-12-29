/** Equal time intervals, scaled to the busiest interval in the window. */
export function CallChart({ bins }: { bins: readonly number[] }) {
  const peak = Math.max(1, ...bins);
  const width = (bins.length - 1) * 10;
  const points = bins
    .map((count, index) => String(index * 10) + ',' + String(44 - (count * 40) / peak))
    .join(' ');
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${String(width)} 46`} preserveAspectRatio="none">
      <polygon points={`0,46 ${points} ${String(width)},46`} fill="currentColor" opacity=".12" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
