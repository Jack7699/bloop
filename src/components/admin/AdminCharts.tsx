import { useState } from 'react';

export type ChartColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

interface SeriesDef {
  key: string;
  label: string;
  dashed?: boolean;
  muted?: boolean;
  color?: ChartColor;
}

const DEFAULT_COLORS: ChartColor[] = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];

const COLOR_STYLE: Record<
  ChartColor,
  {
    stroke: string;
    fill: string;
    areaFill: string;
    dotBg: string;
    text: string;
  }
> = {
  indigo: {
    stroke: 'stroke-indigo-600 dark:stroke-indigo-400',
    fill: 'fill-indigo-600 dark:fill-indigo-400',
    areaFill: 'fill-indigo-500/12 dark:fill-indigo-400/15',
    dotBg: 'bg-indigo-600 dark:bg-indigo-400',
    text: 'text-indigo-600 dark:text-indigo-400',
  },
  emerald: {
    stroke: 'stroke-emerald-600 dark:stroke-emerald-400',
    fill: 'fill-emerald-600 dark:fill-emerald-400',
    areaFill: 'fill-emerald-500/12 dark:fill-emerald-400/15',
    dotBg: 'bg-emerald-600 dark:bg-emerald-400',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  amber: {
    stroke: 'stroke-amber-500 dark:stroke-amber-400',
    fill: 'fill-amber-500 dark:fill-amber-400',
    areaFill: 'fill-amber-500/12 dark:fill-amber-400/15',
    dotBg: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-600 dark:text-amber-400',
  },
  rose: {
    stroke: 'stroke-rose-600 dark:stroke-rose-400',
    fill: 'fill-rose-600 dark:fill-rose-400',
    areaFill: 'fill-rose-500/12 dark:fill-rose-400/15',
    dotBg: 'bg-rose-600 dark:bg-rose-400',
    text: 'text-rose-600 dark:text-rose-400',
  },
  sky: {
    stroke: 'stroke-sky-600 dark:stroke-sky-400',
    fill: 'fill-sky-600 dark:fill-sky-400',
    areaFill: 'fill-sky-500/12 dark:fill-sky-400/15',
    dotBg: 'bg-sky-600 dark:bg-sky-400',
    text: 'text-sky-600 dark:text-sky-400',
  },
  violet: {
    stroke: 'stroke-violet-600 dark:stroke-violet-400',
    fill: 'fill-violet-600 dark:fill-violet-400',
    areaFill: 'fill-violet-500/12 dark:fill-violet-400/15',
    dotBg: 'bg-violet-600 dark:bg-violet-400',
    text: 'text-violet-600 dark:text-violet-400',
  },
};

interface MonochromeChartProps {
  title: string;
  subtitle?: string;
  data: Record<string, string | number>[];
  xKey: string;
  series: SeriesDef[];
  type?: 'line' | 'bar';
  height?: number;
}

export function MonochromeChart({
  title,
  subtitle,
  data,
  xKey,
  series,
  type = 'line',
  height = 220,
}: MonochromeChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 560;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues: number[] = [];
  for (const row of data) {
    for (const s of series) {
      const v = Number(row[s.key] ?? 0);
      if (Number.isFinite(v)) allValues.push(v);
    }
  }
  const rawMax = Math.max(1, ...allValues);
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax * 1.15);

  const count = Math.max(1, data.length);
  const stepX = count > 1 ? plotW / (count - 1) : plotW / 2;

  const toY = (val: number) => padTop + plotH - (val / yMax) * plotH;
  const toX = (idx: number) =>
    type === 'bar'
      ? padLeft + (idx + 0.5) * (plotW / count)
      : count > 1
      ? padLeft + idx * stepX
      : padLeft + plotW / 2;

  const yTicks = [0, Math.round(yMax / 2), yMax];

  const getSeriesColor = (s: SeriesDef, idx: number) =>
    COLOR_STYLE[s.color ?? DEFAULT_COLORS[idx % DEFAULT_COLORS.length]];

  return (
    <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold tracking-tight">{title}</h3>
          {subtitle && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-zinc-600 dark:text-zinc-400">
          {series.map((s, idx) => {
            const palette = getSeriesColor(s, idx);
            return (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className={`inline-block w-2.5 h-2.5 rounded-full ${palette.dotBg}`} />
                <span>{s.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Y-Axis Gridlines */}
          {yTicks.map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-zinc-200 dark:stroke-zinc-800"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-zinc-400 dark:fill-zinc-500 text-[10px] font-mono tabular-nums"
                >
                  {tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick}
                </text>
              </g>
            );
          })}

          {/* Bar Series */}
          {type === 'bar' &&
            data.map((row, idx) => {
              const groupWidth = (plotW / count) * 0.62;
              const barW = Math.max(4, groupWidth / series.length - 2);
              const centerX = toX(idx);
              const startX = centerX - (series.length * (barW + 2)) / 2;

              return (
                <g key={idx}>
                  {series.map((s, sIdx) => {
                    const palette = getSeriesColor(s, sIdx);
                    const val = Number(row[s.key] ?? 0);
                    const y = toY(val);
                    const h = Math.max(2, padTop + plotH - y);
                    return (
                      <rect
                        key={s.key}
                        x={startX + sIdx * (barW + 2)}
                        y={y}
                        width={barW}
                        height={h}
                        rx={3}
                        className={`${palette.fill} transition-opacity`}
                        opacity={hoverIdx === null || hoverIdx === idx ? 0.92 : 0.4}
                      />
                    );
                  })}
                  <rect
                    x={padLeft + idx * (plotW / count)}
                    y={padTop}
                    width={plotW / count}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                </g>
              );
            })}

          {/* Line Series */}
          {type === 'line' &&
            series.map((s, sIdx) => {
              const palette = getSeriesColor(s, sIdx);
              const points = data.map((row, idx) => ({
                x: toX(idx),
                y: toY(Number(row[s.key] ?? 0)),
              }));
              const d = points
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                .join(' ');
              const areaD =
                points.length > 1
                  ? `${d} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
                  : '';

              return (
                <g key={s.key}>
                  {!s.dashed && areaD && sIdx === 0 && (
                    <path d={areaD} className={palette.areaFill} />
                  )}
                  <path
                    d={d}
                    fill="none"
                    strokeWidth={2.2}
                    strokeDasharray={s.dashed ? '4 4' : undefined}
                    className={palette.stroke}
                  />
                  {points.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r={hoverIdx === idx ? 4.5 : 2.5}
                      className={palette.fill}
                    />
                  ))}
                </g>
              );
            })}

          {/* Line Hover Targets */}
          {type === 'line' &&
            data.map((_row, idx) => {
              const sliceW = plotW / count;
              return (
                <rect
                  key={idx}
                  x={padLeft + idx * sliceW}
                  y={padTop}
                  width={sliceW}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              );
            })}

          {/* Hover Guide Line */}
          {hoverIdx !== null && (
            <line
              x1={toX(hoverIdx)}
              y1={padTop}
              x2={toX(hoverIdx)}
              y2={padTop + plotH}
              className="stroke-indigo-400/60 dark:stroke-indigo-500/60"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          )}

          {/* X-Axis Labels */}
          {data.map((row, idx) => {
            const showEvery = count > 10 ? 2 : 1;
            if (idx % showEvery !== 0 && idx !== count - 1) return null;
            return (
              <text
                key={idx}
                x={toX(idx)}
                y={height - 8}
                textAnchor="middle"
                className="fill-zinc-500 dark:fill-zinc-400 text-[10px] font-mono"
              >
                {String(row[xKey] ?? '')}
              </text>
            );
          })}
        </svg>

        {/* Interactive Tooltip */}
        {hoverIdx !== null && data[hoverIdx] && (
          <div className="mt-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-mono font-semibold">{String(data[hoverIdx][xKey])}</span>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              {series.map((s, sIdx) => {
                const palette = getSeriesColor(s, sIdx);
                return (
                  <span key={s.key} className="text-zinc-600 dark:text-zinc-300">
                    {s.label}:{' '}
                    <strong className={palette.text}>
                      {Number(data[hoverIdx][s.key] ?? 0).toLocaleString()}
                    </strong>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
