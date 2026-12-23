"use client";

export function Chart({
  points,
  yLabel,
}: {
  points: { label: string; value: number }[];
  yLabel: string;
}) {
  if (points.length === 0) return null;
  const width = 612;
  const height = 184;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(0.2 * Math.abs(max), 1);
  const floor = Math.max(0, min - 0.15 * span);
  const range = max + 0.15 * span - floor || 1;
  const plotted = points.map((point, index) => {
    const x = 52 + (points.length === 1 ? width / 2 : (index / (points.length - 1)) * width);
    const y = 20 + height - ((point.value - floor) / range) * height;
    return { ...point, x, y };
  });
  const line = plotted.map((point) => `${point.x},${point.y}`).join(" ");
  const first = plotted[0];
  const last = plotted[plotted.length - 1];

  return (
    <figure className="chart">
      <svg viewBox="0 0 680 240" role="img" aria-label={`${yLabel} over time`}>
        <line x1={52} y1={20} x2={52} y2={20 + height} className="chart-axis" />
        <line
          x1={52}
          y1={20 + height}
          x2={52 + width}
          y2={20 + height}
          className="chart-axis"
        />
        <text x={8} y={24} className="chart-label">
          {Math.round(max)}
        </text>
        <text x={8} y={20 + height} className="chart-label">
          {Math.round(min)}
        </text>
        {plotted.length > 1 ? (
          <polyline points={line} className="chart-line" />
        ) : null}
        {plotted.map((point) => (
          <circle
            key={`${point.label}-${point.x}`}
            cx={point.x}
            cy={point.y}
            r="7"
            className="chart-dot"
          />
        ))}
        <text
          x={first.x}
          y={232}
          className="chart-label"
          textAnchor={plotted.length === 1 ? "middle" : "start"}
        >
          {first.label}
        </text>
        {plotted.length > 1 ? (
          <text x={last.x} y={232} className="chart-label" textAnchor="end">
            {last.label}
          </text>
        ) : null}
      </svg>
      <figcaption>{yLabel}</figcaption>
    </figure>
  );
}
