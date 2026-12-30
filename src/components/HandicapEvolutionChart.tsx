import React, { useId, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { HandicapHistoryPoint } from '../utils/stats';

interface HandicapEvolutionChartProps {
    history: HandicapHistoryPoint[];
}

const formatHandicap = (handicap: number): string =>
    handicap < 0 ? `+${Math.abs(handicap).toFixed(1)}` : handicap.toFixed(1);

const formatShortDate = (date: Date): string =>
    date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });

export const HandicapEvolutionChart: React.FC<HandicapEvolutionChartProps> = ({ history }) => {
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const gradientId = useId();

    if (history.length === 0) return null;

    const activeIndex =
        selectedIndex !== null && selectedIndex >= 0 && selectedIndex < history.length
            ? selectedIndex
            : history.length - 1;
    const activePoint = history[activeIndex];
    const firstPoint = history[0];
    const lastPoint = history[history.length - 1];

    const overallDelta =
        history.length >= 2
            ? Math.round((lastPoint.handicap - firstPoint.handicap) * 10) / 10
            : null;

    const rawMin = Math.min(...history.map(p => p.handicap));
    const rawMax = Math.max(...history.map(p => p.handicap));
    const yMin = rawMin === rawMax ? Math.floor(rawMin) - 2 : Math.floor(rawMin - 0.5);
    const yMax = rawMin === rawMax ? Math.ceil(rawMax) + 2 : Math.ceil(rawMax + 0.5);
    const yMid = (yMin + yMax) / 2;

    const width = 320;
    const height = 150;
    const pad = { top: 14, right: 14, bottom: 26, left: 36 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;

    const toX = (index: number): number =>
        history.length === 1
            ? pad.left + plotWidth / 2
            : pad.left + (index / (history.length - 1)) * plotWidth;

    const toY = (value: number): number =>
        pad.top + ((yMax - value) / (yMax - yMin)) * plotHeight;

    const points = history.map((point, index) => ({
        x: toX(index),
        y: toY(point.handicap),
        point,
    }));

    const linePoints = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const baselineY = pad.top + plotHeight;
    const areaPath =
        points.length >= 2
            ? `M ${points[0].x.toFixed(1)},${baselineY} L ${points
                .map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(' L ')} L ${points[points.length - 1].x.toFixed(1)},${baselineY} Z`
            : '';

    const activeCoords = points[activeIndex];
    const midIndex = Math.floor((history.length - 1) / 2);

    const chartLabel =
        history.length === 1
            ? `Evolución del hándicap: ronda ${firstPoint.roundNumber}, hándicap ${formatHandicap(firstPoint.handicap)}`
            : `Evolución del hándicap desde ronda ${firstPoint.roundNumber} (${formatHandicap(firstPoint.handicap)}) hasta ronda ${lastPoint.roundNumber} (${formatHandicap(lastPoint.handicap)})`;

    return (
        <figure className="mt-4 pt-4 border-t theme-border">
            <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider theme-text-secondary">
                    Evolución por ronda
                </span>
                {overallDelta !== null && (
                    <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                            overallDelta < 0
                                ? 'theme-text-accent-green'
                                : overallDelta > 0
                                    ? 'theme-text-accent-red'
                                    : 'theme-text-tertiary'
                        }`}
                    >
                        {overallDelta < 0 ? (
                            <TrendingDown size={14} aria-hidden="true" />
                        ) : overallDelta > 0 ? (
                            <TrendingUp size={14} aria-hidden="true" />
                        ) : (
                            <Minus size={14} aria-hidden="true" />
                        )}
                        {overallDelta > 0 ? `+${overallDelta.toFixed(1)}` : overallDelta.toFixed(1)} desde R{firstPoint.roundNumber}
                    </span>
                )}
            </div>

            {/* Selected round inspector */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg theme-bg-tertiary mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                    <button
                        type="button"
                        onClick={() => setSelectedIndex(Math.max(0, activeIndex - 1))}
                        disabled={activeIndex === 0}
                        aria-label="Ronda anterior"
                        className="w-7 h-7 flex items-center justify-center rounded-md theme-bg-secondary border theme-border theme-text-primary disabled:opacity-35 shrink-0"
                    >
                        <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedIndex(Math.min(history.length - 1, activeIndex + 1))}
                        disabled={activeIndex === history.length - 1}
                        aria-label="Ronda siguiente"
                        className="w-7 h-7 flex items-center justify-center rounded-md theme-bg-secondary border theme-border theme-text-primary disabled:opacity-35 shrink-0"
                    >
                        <ChevronRight size={14} aria-hidden="true" />
                    </button>
                    <span className="text-xs font-semibold theme-text-secondary truncate">
                        R{activePoint.roundNumber} · {formatShortDate(activePoint.date)}
                    </span>
                </div>
                <div className="text-xs font-mono shrink-0">
                    <span className="font-bold theme-text-primary">
                        {formatHandicap(activePoint.handicap)}
                    </span>
                    <span className="theme-text-tertiary"> · Bruto {activePoint.grossScore}</span>
                </div>
            </div>

            {/* Line chart */}
            <svg
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={chartLabel}
                className="w-full h-auto block select-none overflow-visible"
            >
                <title>{chartLabel}</title>
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent-blue)" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="var(--accent-blue)" stopOpacity="0.02" />
                    </linearGradient>
                </defs>

                {/* Horizontal grid lines & Y labels */}
                {[yMax, yMid, yMin].map((tick) => {
                    const y = toY(tick);
                    return (
                        <g key={tick}>
                            <line
                                x1={pad.left}
                                y1={y}
                                x2={width - pad.right}
                                y2={y}
                                stroke="var(--border-primary)"
                                strokeDasharray="3 3"
                                strokeWidth="1"
                            />
                            <text
                                x={pad.left - 6}
                                y={y + 3}
                                textAnchor="end"
                                fontSize="10"
                                fill="var(--text-tertiary)"
                                className="font-mono"
                            >
                                {formatHandicap(tick)}
                            </text>
                        </g>
                    );
                })}

                {/* Active vertical guide */}
                <line
                    x1={activeCoords.x}
                    y1={pad.top}
                    x2={activeCoords.x}
                    y2={baselineY}
                    stroke="var(--border-secondary)"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                />

                {/* Area fill */}
                {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

                {/* Evolution line */}
                {points.length >= 2 && (
                    <polyline
                        fill="none"
                        stroke="var(--accent-blue)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={linePoints}
                    />
                )}

                {/* Round points */}
                {points.map((coords, index) => {
                    const isActive = index === activeIndex;
                    return (
                        <g key={coords.point.roundId}>
                            <circle
                                cx={coords.x}
                                cy={coords.y}
                                r={isActive ? 5 : 3}
                                fill={isActive ? 'var(--accent-blue)' : 'var(--bg-secondary)'}
                                stroke={isActive ? 'var(--bg-secondary)' : 'var(--accent-blue)'}
                                strokeWidth={2}
                            />
                            <circle
                                cx={coords.x}
                                cy={coords.y}
                                r={12}
                                fill="transparent"
                                className="cursor-pointer"
                                onClick={() => setSelectedIndex(index)}
                            />
                        </g>
                    );
                })}

                {/* X-axis labels */}
                {history.length === 1 ? (
                    <text
                        x={toX(0)}
                        y={height - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--text-tertiary)"
                        className="font-mono"
                    >
                        R{firstPoint.roundNumber}
                    </text>
                ) : (
                    <>
                        <text
                            x={toX(0)}
                            y={height - 6}
                            textAnchor="start"
                            fontSize="10"
                            fill="var(--text-tertiary)"
                            className="font-mono"
                        >
                            R{firstPoint.roundNumber}
                        </text>
                        {history.length >= 5 && (
                            <text
                                x={toX(midIndex)}
                                y={height - 6}
                                textAnchor="middle"
                                fontSize="10"
                                fill="var(--text-tertiary)"
                                className="font-mono"
                            >
                                R{history[midIndex].roundNumber}
                            </text>
                        )}
                        <text
                            x={toX(history.length - 1)}
                            y={height - 6}
                            textAnchor="end"
                            fontSize="10"
                            fill="var(--text-tertiary)"
                            className="font-mono"
                        >
                            R{lastPoint.roundNumber}
                        </text>
                    </>
                )}
            </svg>

            <figcaption className="text-[11px] theme-text-tertiary mt-1">
                Mín {formatHandicap(rawMin)} · Máx {formatHandicap(rawMax)} ·{' '}
                {history.length} {history.length === 1 ? 'ronda calculada' : 'rondas calculadas'}
            </figcaption>
        </figure>
    );
};
