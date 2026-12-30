import React, { useState } from 'react';
import { ArrowLeft, Menu, CloudUpload, CloudDownload, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { APP_VERSION } from '../constants/version';
import type { FairwayHitProgression, HandicapBreakdown, HandicapHistoryPoint, HistoricalClubDistance, LostBallsAverage } from '../utils/stats';
import type { GolfClub } from '../types';
import { BagManager } from './BagManager';
import { HandicapEvolutionChart } from './HandicapEvolutionChart';
import { db } from '../db/database';
import {
    backupToGoogleDrive,
    isGoogleDriveConfigured,
    restoreFromGoogleDrive,
} from '../services/googleDriveService';

interface ProfileProps {
    playerName: string;
    breakdown: HandicapBreakdown;
    handicapHistory: HandicapHistoryPoint[];
    roundsCount: number;
    lostBallsAverage: LostBallsAverage | null;
    fairwayProgression: FairwayHitProgression;
    historicalClubDistances: HistoricalClubDistance[];
    bag: GolfClub[];
    onAddClub: (club: GolfClub) => void;
    onRemoveClub: (club: GolfClub) => void;
    onMoveClub: (fromIndex: number, toIndex: number) => void;
    onNameChange: (name: string) => void;
    onMenuClick: () => void;
    onBack: () => void;
}

export const Profile: React.FC<ProfileProps> = ({ playerName, breakdown, handicapHistory, roundsCount, lostBallsAverage, fairwayProgression, historicalClubDistances, bag, onAddClub, onRemoveClub, onMoveClub, onNameChange, onMenuClick, onBack }) => {
    const [backupStatus, setBackupStatus] = useState<string | null>(null);
    const [isBackingUp, setIsBackingUp] = useState(false);

    const handleBackup = async () => {
        setIsBackingUp(true);
        setBackupStatus(null);
        try {
            const bytes = await db.exportDatabase();
            const { modifiedTime } = await backupToGoogleDrive(bytes, true);
            const dateStr = new Date(modifiedTime).toLocaleString('es-AR');
            setBackupStatus(`Backup guardado: ${dateStr}`);
        } catch (err) {
            setBackupStatus(err instanceof Error ? err.message : 'Error al hacer backup');
        } finally {
            setIsBackingUp(false);
        }
    };

    const handleRestore = async () => {
        setIsBackingUp(true);
        setBackupStatus(null);
        try {
            const bytes = await restoreFromGoogleDrive();
            await db.importDatabase(bytes);
            setBackupStatus('Backup restaurado. Recargando...');
            window.location.reload();
        } catch (err) {
            setBackupStatus(err instanceof Error ? err.message : 'Error al restaurar');
            setIsBackingUp(false);
        }
    };
    const formatHandicap = (handicap: number): string =>
        handicap < 0 ? `+${Math.abs(handicap).toFixed(1)}` : handicap.toFixed(1);

    const formatDate = (date: Date): string =>
        date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const formatShortDate = (date: Date): string =>
        date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });

    const formatDateRange = (startDate: Date, endDate: Date): string => {
        const start = formatShortDate(startDate);
        const end = formatShortDate(endDate);
        return start === end ? start : `${start} – ${end}`;
    };

    const getFairwayGroupLabel = (index: number, totalGroups: number, roundsInGroup: number): string => {
        const fromEnd = totalGroups - 1 - index;
        if (fromEnd === 0) {
            return roundsInGroup === 1 ? 'Última ronda' : `Últimas ${roundsInGroup} rondas`;
        }
        if (fromEnd === 1) {
            return roundsInGroup === 1 ? 'Anterior (1 ronda)' : `Anteriores ${roundsInGroup} rondas`;
        }
        return roundsInGroup === 1 ? 'Previa (1 ronda)' : `Previas ${roundsInGroup} rondas`;
    };

    const fairwayGroups = fairwayProgression.groups;
    const latestFairwayGroup = fairwayGroups.length > 0 ? fairwayGroups[fairwayGroups.length - 1] : null;
    const prevFairwayGroup = fairwayGroups.length >= 2 ? fairwayGroups[fairwayGroups.length - 2] : null;
    const fairwayDelta = latestFairwayGroup && prevFairwayGroup
        ? Math.round((latestFairwayGroup.percentage - prevFairwayGroup.percentage) * 10) / 10
        : null;

    return (
        <div className="flex flex-col h-screen w-full theme-bg-primary theme-text-primary fixed inset-0">
            {/* Header - Fixed at top */}
            <div className="relative p-4 theme-bg-secondary theme-border border-b flex items-center justify-between shrink-0 shadow-sm z-10">
                <div className="flex items-center">
                    <button onClick={onBack} className="p-2 mr-4 theme-btn-primary rounded-full shadow-sm">
                        <ArrowLeft size={24} />
                    </button>
                    <h1 className="text-2xl font-bold">Perfil</h1>
                </div>
                <button
                    onClick={onMenuClick}
                    className="p-3 theme-btn-primary rounded-lg shadow-sm"
                >
                    <Menu size={24} />
                </button>
                {/* Version indicator */}
                <span className="absolute top-2 right-2 text-[10px] theme-text-tertiary font-mono">
                    v{APP_VERSION}
                </span>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 pb-20 space-y-4">
                {/* Nombre */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <label className="text-sm font-bold uppercase tracking-wider theme-text-secondary block mb-2">
                        Nombre
                    </label>
                    <input
                        type="text"
                        value={playerName}
                        onChange={(e) => onNameChange(e.target.value)}
                        placeholder="Tu nombre"
                        className="p-3 rounded-lg border theme-border theme-card theme-text-primary w-full"
                    />
                </div>

                {/* Mi Bolsa */}
                <BagManager bag={bag} onAddClub={onAddClub} onRemoveClub={onRemoveClub} onMoveClub={onMoveClub} />

                {/* Hándicap estimado */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary mb-3">
                        Hándicap estimado
                    </h3>
                    {breakdown.handicap === null ? (
                        <div className="text-4xl font-black theme-text-tertiary">-</div>
                    ) : (
                        <div className="text-4xl font-black">{formatHandicap(breakdown.handicap)}</div>
                    )}
                    <div className="text-xs theme-text-tertiary mt-1">
                        {breakdown.handicap === null
                            ? 'Necesitás al menos 3 rondas de 18 hoyos para calcular tu Hándicap Índice (WHS)'
                            : `Índice WHS — promedio de tus mejores ${breakdown.usedCount} diferenciales de tus últimas ${breakdown.rounds.length} rondas de 18 hoyos`}
                    </div>
                    <HandicapEvolutionChart history={handicapHistory} />
                    {breakdown.rounds.length > 0 && (
                        <div className="mt-4 space-y-2">
                            {breakdown.rounds.map((round) => (
                                <div
                                    key={round.id}
                                    className="flex items-center justify-between p-2 rounded-lg theme-bg-tertiary"
                                >
                                    <div className="flex flex-col">
                                        <span className="text-sm theme-text-primary">
                                            {round.date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                        </span>
                                        <span className="text-xs theme-text-tertiary">
                                            Bruto {round.grossScore} · Ajustado {round.adjustedGrossScore}
                                        </span>
                                    </div>
                                    <span className="text-lg font-bold theme-text-primary">
                                        {round.differential.toFixed(1)}
                                        {round.usedInIndex && <span className="theme-text-accent-green text-xs"> · usada</span>}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Promedio de bolas perdidas (últimas 5 rondas) */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary mb-3">
                        Promedio de bolas perdidas
                    </h3>
                    {lostBallsAverage === null ? (
                        <div className="text-4xl font-black theme-text-tertiary">-</div>
                    ) : (
                        <div className="text-4xl font-black">{lostBallsAverage.average.toFixed(1)}</div>
                    )}
                    <div className="text-xs theme-text-tertiary mt-1">
                        {lostBallsAverage === null
                            ? 'Necesitás rondas jugadas para calcular tu promedio'
                            : `${lostBallsAverage.totalLostBalls} bolas perdidas en tus últimas ${lostBallsAverage.roundsConsidered} rondas`}
                    </div>
                </div>

                {/* Progresión de Fairways Hit (últimos 3 grupos de 5 rondas) */}
                <article className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary mb-1">
                        Fairways Hit
                    </h3>
                    <div className="text-xs theme-text-tertiary mb-3">
                        Progresión en los últimos 3 grupos de 5 rondas (hasta 15 rondas)
                    </div>
                    {latestFairwayGroup === null ? (
                        <>
                            <div className="text-4xl font-black theme-text-tertiary">-</div>
                            <div className="text-xs theme-text-tertiary mt-1">
                                Necesitás rondas finalizadas con Fairway Hit registrado para ver tu progresión
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="flex items-baseline gap-3">
                                <div className="text-4xl font-black">
                                    {latestFairwayGroup.percentage.toFixed(1)}%
                                </div>
                                {fairwayDelta !== null && (
                                    <span
                                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                                            fairwayDelta > 0
                                                ? 'theme-text-accent-green'
                                                : fairwayDelta < 0
                                                    ? 'theme-text-accent-red'
                                                    : 'theme-text-tertiary'
                                        }`}
                                    >
                                        {fairwayDelta > 0 ? (
                                            <TrendingUp size={14} aria-hidden="true" />
                                        ) : fairwayDelta < 0 ? (
                                            <TrendingDown size={14} aria-hidden="true" />
                                        ) : (
                                            <Minus size={14} aria-hidden="true" />
                                        )}
                                        {fairwayDelta > 0 ? `+${fairwayDelta.toFixed(1)}%` : `${fairwayDelta.toFixed(1)}%`} vs. bloque anterior
                                    </span>
                                )}
                            </div>
                            <div className="text-xs theme-text-tertiary mt-1">
                                {latestFairwayGroup.hits} de {latestFairwayGroup.opportunities} fairways en{' '}
                                {latestFairwayGroup.roundsCount === 1
                                    ? 'tu última ronda'
                                    : `tus últimas ${latestFairwayGroup.roundsCount} rondas`}
                            </div>

                            <div className="mt-4 space-y-2.5">
                                {fairwayGroups.map((group, index) => {
                                    const isLatest = index === fairwayGroups.length - 1;
                                    const label = getFairwayGroupLabel(index, fairwayGroups.length, group.roundsCount);
                                    const fillStyle = {
                                        '--progress-bar-fill': isLatest ? 'var(--accent-green)' : 'var(--accent-blue)',
                                    } as React.CSSProperties;

                                    return (
                                        <div
                                            key={group.groupNumber}
                                            className="p-2.5 rounded-lg theme-bg-tertiary"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-sm font-bold theme-text-primary">
                                                        {label}
                                                    </span>
                                                    <span className="text-xs theme-text-tertiary">
                                                        {formatDateRange(group.startDate, group.endDate)}
                                                    </span>
                                                </div>
                                                <div className="flex items-baseline gap-2 shrink-0">
                                                    <span className="text-xs font-mono theme-text-tertiary">
                                                        {group.hits}/{group.opportunities}
                                                    </span>
                                                    <span className="text-lg font-bold font-mono theme-text-primary">
                                                        {group.percentage.toFixed(1)}%
                                                    </span>
                                                </div>
                                            </div>
                                            <progress
                                                className="fairway-progress w-full h-2 mt-2 block"
                                                value={group.percentage}
                                                max={100}
                                                style={fillStyle}
                                                aria-label={`${label}: ${group.percentage.toFixed(1)}% fairways hit`}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </article>

                {/* Distancias por palo (máx últimas 10 rondas, prom últimas 5 rondas) */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary mb-1">
                        Distancia por palo
                    </h3>
                    <div className="text-xs theme-text-tertiary mb-3">
                        Máx. últimas 10 rondas · Prom. y golpes últimas 5 rondas
                    </div>
                    {historicalClubDistances.length === 0 ? (
                        <div className="text-xs theme-text-tertiary italic">
                            Sin datos de distancia aún
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 px-2 text-[11px] font-bold uppercase tracking-wider theme-text-tertiary">
                                <span>Palo</span>
                                <span className="w-12 text-right">Prom</span>
                                <span className="w-10 text-right">Golpes</span>
                                <span className="w-12 text-right">Máx</span>
                            </div>
                            {historicalClubDistances.map((item) => (
                                <div
                                    key={item.club}
                                    className="grid grid-cols-[1fr_auto_auto_auto] gap-3 items-center p-2 rounded-lg theme-bg-tertiary"
                                >
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-sm font-bold theme-text-primary">{item.club}</span>
                                        <span className="text-xs theme-text-tertiary truncate">
                                            {formatDate(item.date)} · Hoyo {item.holeNumber}
                                        </span>
                                    </div>
                                    <span className="w-12 text-right text-sm font-bold font-mono theme-text-primary">
                                        {item.averageDistance !== null ? `${item.averageDistance}y` : '-'}
                                    </span>
                                    <span className="w-10 text-right text-xs font-mono theme-text-secondary">
                                        {item.shotCount}
                                    </span>
                                    <span className="w-12 text-right text-base font-bold font-mono theme-text-primary">
                                        {item.distance}y
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Rondas completadas */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary mb-3">
                        Rondas completadas
                    </h3>
                    <div className="text-4xl font-black">{roundsCount}</div>
                </div>

                {/* Backup en Google Drive */}
                <div className="p-4 theme-card rounded-lg border-2 shadow-sm space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider theme-text-secondary">
                        Backup en la nube (Google Drive)
                    </h3>
                    {!isGoogleDriveConfigured() ? (
                        <p className="text-xs theme-text-tertiary">
                            Configurá <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> en{' '}
                            <code className="font-mono">.env</code> para habilitar el backup en Google Drive.
                        </p>
                    ) : (
                        <>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleBackup}
                                    disabled={isBackingUp}
                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 theme-btn-primary rounded-lg font-semibold text-sm disabled:opacity-50"
                                >
                                    <CloudUpload size={18} />
                                    {isBackingUp ? 'Procesando...' : 'Backup ahora'}
                                </button>
                                <button
                                    onClick={handleRestore}
                                    disabled={isBackingUp}
                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 theme-bg-tertiary theme-text-primary rounded-lg font-semibold text-sm border theme-border disabled:opacity-50"
                                >
                                    <CloudDownload size={18} />
                                    Restaurar
                                </button>
                            </div>
                            {backupStatus && (
                                <p className="text-xs theme-text-secondary">{backupStatus}</p>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
