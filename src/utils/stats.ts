import type { Hole, HoleScore, Round, ShotDetail } from '../types';
import { getCourseById } from '../data/course';

export interface ClubDistance {
    club: string;
    distance: number;
}

export interface ClubRoundStats {
    club: string;
    shotsCount: number;
    maxDistance: number;
    avgDistance: number;
}

export interface ValidShotsSummary {
    validShots: number;
    totalNonPuttShots: number;
}

function getCourseForRound(round: Round, fallbackCourse?: Hole[]): Hole[] {
    if (round.courseId) {
        return getCourseById(round.courseId).holes;
    }
    return fallbackCourse || getCourseById().holes;
}

// Max acceptable GPS accuracy (meters) for a shot's distance to be trusted in
// club distance stats. Worse fixes (e.g. ~98 m) produce absurd distances.
export const MAX_DISTANCE_ACCURACY = 20;

// A shot is eligible for distance stats only when its location accuracy is a
// known value within the threshold. Shots with no accuracy (legacy rounds) are
// excluded — their distance measurement can't be trusted.
function hasUsableAccuracy(shot: ShotDetail): boolean {
    const accuracy = shot.location?.accuracy;
    return accuracy != null && accuracy <= MAX_DISTANCE_ACCURACY;
}

// Plausible upper bound for a single golf shot, in yards. Anything above is a
// bad measurement (bogus GPS distance) and is excluded from club distance stats.
export const MAX_CLUB_DISTANCE = 290;

// A shot counts toward club distance stats only when all of these hold:
// a real club (not LostBall or Putter), marked STATS, has a distance, within
// the plausible max, and its GPS accuracy is known and within threshold.
function isDistanceStatShot(shot: ShotDetail): shot is ShotDetail & { distance: number } {
    if (shot.club === 'LostBall' || shot.club === 'Pt') return false;
    if (shot.isRepresentative !== true) return false;
    if (shot.distance == null) return false;
    if (shot.distance > MAX_CLUB_DISTANCE) return false;
    return hasUsableAccuracy(shot);
}

// Count shots recorded with the 'LostBall' club across all holes.
export function countLostBalls(scores: Record<number, HoleScore>): number {
    let count = 0;

    Object.values(scores).forEach(score => {
        const details = score.approachShotsDetails || [];
        details.forEach(shot => {
            if (shot.club === 'LostBall') {
                count++;
            }
        });
    });

    return count;
}

// Max distance per club (yards, rounded), counting only shots marked as representative
// (STATS) and excluding 'LostBall' and shots with no distance.
export function maxDistanceByClub(scores: Record<number, HoleScore>): ClubDistance[] {
    const maxByClub = new Map<string, number>();

    Object.values(scores).forEach(score => {
        const details = score.approachShotsDetails || [];
        details.forEach(shot => {
            if (!isDistanceStatShot(shot)) return;

            const current = maxByClub.get(shot.club);
            if (current === undefined || shot.distance > current) {
                maxByClub.set(shot.club, shot.distance);
            }
        });
    });

    return Array.from(maxByClub.entries())
        .map(([club, distance]) => ({ club, distance: Math.round(distance) }))
        .sort((a, b) => b.distance - a.distance);
}

// Per-club distance statistics (shot count, max distance, avg distance in yards)
// for a single round, counting only shots eligible for distance stats.
export function clubDistanceStatsByRound(scores: Record<number, HoleScore>): ClubRoundStats[] {
    const byClub = new Map<string, { count: number; sum: number; max: number }>();

    Object.values(scores).forEach(score => {
        const details = score.approachShotsDetails || [];
        details.forEach(shot => {
            if (!isDistanceStatShot(shot)) return;

            const current = byClub.get(shot.club);
            if (!current) {
                byClub.set(shot.club, { count: 1, sum: shot.distance, max: shot.distance });
            } else {
                current.count += 1;
                current.sum += shot.distance;
                if (shot.distance > current.max) {
                    current.max = shot.distance;
                }
            }
        });
    });

    return Array.from(byClub.entries())
        .map(([club, entry]) => ({
            club,
            shotsCount: entry.count,
            maxDistance: Math.round(entry.max),
            avgDistance: Math.round(entry.sum / entry.count),
        }))
        .sort((a, b) =>
            b.maxDistance - a.maxDistance ||
            b.avgDistance - a.avgDistance ||
            a.club.localeCompare(b.club)
        );
}

// Count of valid stat-eligible shots vs total non-putt strokes in a round.
export function validShotsSummary(scores: Record<number, HoleScore>): ValidShotsSummary {
    let validShots = 0;
    let totalNonPuttShots = 0;

    Object.values(scores).forEach(score => {
        totalNonPuttShots += score.approachShots || 0;
        const details = score.approachShotsDetails || [];
        details.forEach(shot => {
            if (isDistanceStatShot(shot)) {
                validShots += 1;
            }
        });
    });

    return { validShots, totalNonPuttShots };
}

// Most recent `window` rounds, newest first.
function recentRounds(rounds: Round[], window: number): Round[] {
    return [...rounds]
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, window);
}

// ==== WHS (World Handicap System) estimated handicap ====

// Courses excluded from WHS handicap calculation (e.g. 9-hole executive / par-3 courses).
export const HANDICAP_EXCLUDED_COURSE_IDS = ['4']; // Goodyear Golf Club

// Golf defaults used when course ratings are not stored in the app.
export const WHS_SLOPE_DEFAULT = 113;
export const WHS_PCC_DEFAULT = 0;
export const WHS_MAX_ROUNDS = 20;

export interface HandicapRoundDetail {
    id: string;
    date: Date;
    grossScore: number;
    adjustedGrossScore: number;
    differential: number;
    usedInIndex: boolean;
}

export interface HandicapBreakdown {
    handicap: number | null;
    rounds: HandicapRoundDetail[];
    usedCount: number;
    averageDifferential: number | null;
    adjustment: number;
}

export interface HandicapCalculationOptions {
    courseRating?: number;   // default: course par
    slopeRating?: number;    // default: 113
    pcc?: number;            // default: 0
    maxRounds?: number;      // default: 20
}

// Sum of pars for all holes (used as the default Course Rating).
export function coursePar(course: Hole[]): number {
    return course.reduce((sum, hole) => sum + hole.par, 0);
}

// Net double bogey: par + 2 + handicap strokes. With no established handicap
// index, handicap strokes default to 0 (scratch), so the cap is par + 2.
function netDoubleBogey(hole: Hole): number {
    return hole.par + 2;
}

// Raw gross score (sum of all strokes) for a round.
function grossScore(round: Round): number {
    return Object.values(round.scores).reduce(
        (sum, score) => sum + score.approachShots + score.putts,
        0
    );
}

// Adjusted Gross Score: per-hole score capped at net double bogey (par + 2).
export function adjustedGrossScore(round: Round, course?: Hole[]): number {
    const courseHoles = getCourseForRound(round, course);
    let ags = 0;
    Object.values(round.scores).forEach(score => {
        const hole = courseHoles.find(h => h.number === score.holeNumber);
        const total = score.approachShots + score.putts;
        if (total > 0 && hole) {
            ags += Math.min(total, netDoubleBogey(hole));
        }
    });
    return ags;
}

// Score differential (WHS): (AGS - Course Rating - PCC) * 113 / Slope Rating.
export function scoreDifferential(
    ags: number,
    courseRating: number,
    slopeRating: number = WHS_SLOPE_DEFAULT,
    pcc: number = WHS_PCC_DEFAULT
): number {
    return ((ags - courseRating - pcc) * 113) / slopeRating;
}

// WHS: how many of the best differentials to average, and the adjustment to
// subtract, based on the number of available differentials.
function differentialsToUse(count: number): { use: number; adjustment: number } {
    if (count >= 20) return { use: 8, adjustment: 0 };
    if (count >= 19) return { use: 7, adjustment: 0 };
    if (count >= 17) return { use: 6, adjustment: 0 };
    if (count >= 15) return { use: 5, adjustment: 0 };
    if (count >= 12) return { use: 4, adjustment: 0 };
    if (count >= 9) return { use: 3, adjustment: 0 };
    if (count >= 7) return { use: 2, adjustment: 0 };
    if (count === 6) return { use: 2, adjustment: 1 };
    if (count === 5) return { use: 1, adjustment: 0 };
    if (count === 4) return { use: 1, adjustment: 1 };
    if (count === 3) return { use: 1, adjustment: 2 };
    return { use: 0, adjustment: 0 };
}

function roundToDecimal(value: number, decimals = 1): number {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}

// A round is a complete 18-hole round when all 18 holes have recorded shots.
function isCompleteRound(round: Round, course?: Hole[]): boolean {
    const courseHoles = getCourseForRound(round, course);
    return courseHoles.every(hole => {
        const score = round.scores[hole.number];
        const holeTotal = score ? score.approachShots + score.putts : 0;
        return holeTotal > 0;
    });
}

// Complete 18-hole rounds from courses eligible for WHS handicap calculation.
function handicapEligibleRounds(rounds: Round[], course?: Hole[]): Round[] {
    return rounds.filter(
        r => (!r.courseId || !HANDICAP_EXCLUDED_COURSE_IDS.includes(r.courseId)) && isCompleteRound(r, course)
    );
}

export function calculateHandicapBreakdown(
    rounds: Round[],
    course?: Hole[],
    options: HandicapCalculationOptions = {}
): HandicapBreakdown {
    const complete = handicapEligibleRounds(rounds, course);
    const slopeRating = options.slopeRating ?? WHS_SLOPE_DEFAULT;
    const pcc = options.pcc ?? WHS_PCC_DEFAULT;
    const maxRounds = options.maxRounds ?? WHS_MAX_ROUNDS;

    const recent = recentRounds(complete, maxRounds);

    const details: HandicapRoundDetail[] = recent.map(round => {
        const courseHoles = getCourseForRound(round, course);
        const ags = adjustedGrossScore(round, courseHoles);
        const roundCourseRating = options.courseRating ?? coursePar(courseHoles);
        return {
            id: round.id,
            date: round.date,
            grossScore: grossScore(round),
            adjustedGrossScore: ags,
            differential: roundToDecimal(scoreDifferential(ags, roundCourseRating, slopeRating, pcc)),
            usedInIndex: false,
        };
    });

    const { use, adjustment } = differentialsToUse(details.length);

    if (use === 0) {
        return {
            handicap: null,
            rounds: details,
            usedCount: 0,
            averageDifferential: null,
            adjustment: 0,
        };
    }

    const bestAsc = [...details]
        .sort((a, b) => a.differential - b.differential)
        .slice(0, use);
    const usedIds = new Set(bestAsc.map(d => d.id));
    const markedRounds = details.map(d => ({ ...d, usedInIndex: usedIds.has(d.id) }));

    const average = bestAsc.reduce((acc, d) => acc + d.differential, 0) / bestAsc.length;
    const handicap = roundToDecimal(average - adjustment);

    return {
        handicap,
        rounds: markedRounds,
        usedCount: use,
        averageDifferential: roundToDecimal(average),
        adjustment,
    };
}

export function calculateEstimatedHandicap(
    rounds: Round[],
    course?: Hole[],
    options: HandicapCalculationOptions = {}
): number | null {
    return calculateHandicapBreakdown(rounds, course, options).handicap;
}

export interface HandicapHistoryPoint {
    roundId: string;
    date: Date;
    roundNumber: number;
    handicap: number;
    grossScore: number;
    adjustedGrossScore: number;
    differential: number;
}

// Chronological evolution of estimated WHS handicap after each eligible round played.
// Excludes incomplete rounds and courses in HANDICAP_EXCLUDED_COURSE_IDS.
export function calculateHandicapHistory(
    rounds: Round[],
    course?: Hole[],
    options: HandicapCalculationOptions = {}
): HandicapHistoryPoint[] {
    const chronological = [...handicapEligibleRounds(rounds, course)].sort(
        (a, b) => a.date.getTime() - b.date.getTime()
    );

    const history: HandicapHistoryPoint[] = [];

    for (let i = 0; i < chronological.length; i++) {
        const round = chronological[i];
        const prefix = chronological.slice(0, i + 1);
        const breakdown = calculateHandicapBreakdown(prefix, course, options);
        if (breakdown.handicap === null) continue;

        const detail = breakdown.rounds.find(d => d.id === round.id);
        if (!detail) continue;

        history.push({
            roundId: round.id,
            date: round.date,
            roundNumber: i + 1,
            handicap: breakdown.handicap,
            grossScore: detail.grossScore,
            adjustedGrossScore: detail.adjustedGrossScore,
            differential: detail.differential,
        });
    }

    return history;
}

// ==== P-06 / P-07: cross-round aggregates for the player profile ====

export const LOST_BALLS_WINDOW = 5;
export const MAX_DISTANCE_WINDOW = 10;
export const AVG_DISTANCE_WINDOW = 5;

export interface LostBallsAverage {
    average: number;
    roundsConsidered: number;
    totalLostBalls: number;
}

// P-06: average lost balls per round over the last `window` rounds.
// Only finished rounds that completed all 18 holes are considered.
export function averageLostBalls(
    rounds: Round[],
    course?: Hole[],
    window: number = LOST_BALLS_WINDOW
): LostBallsAverage | null {
    const eligible = rounds.filter(round => round.isFinished && isCompleteRound(round, course));
    const recent = recentRounds(eligible, window);
    if (recent.length === 0) return null;

    const totalLostBalls = recent.reduce(
        (sum, round) => sum + countLostBalls(round.scores),
        0
    );

    return {
        average: roundToDecimal(totalLostBalls / recent.length),
        roundsConsidered: recent.length,
        totalLostBalls,
    };
}

// A single club's best distance (with round date and hole) plus recent average
// distance and shot count over the last `AVG_DISTANCE_WINDOW` rounds.
export interface HistoricalClubDistance {
    club: string;
    distance: number;
    date: Date;
    holeNumber: number;
    averageDistance: number | null;
    shotCount: number;
}

// Returns a sortable (group, order) tuple for standard golf club ordering:
// Woods (Dr, 1w..9w) -> Hybrids (2h..6h, Hy) -> Irons (1i..9i) ->
// Wedges (Pw, Gw/Aw, Sd/Sw, numeric lofts like 52/56/60, Lw) -> Putter -> Other.
function clubSortKey(club: string): [number, number, string] {
    const normalized = club.trim().toLowerCase();

    if (normalized === 'dr' || normalized === 'driver') return [0, 1, normalized];
    const woodMatch = normalized.match(/^(\d+)w$/);
    if (woodMatch) return [0, Number(woodMatch[1]), normalized];

    if (normalized === 'hy' || normalized === 'h') return [1, 4, normalized];
    const hybridMatch = normalized.match(/^(\d+)h$/);
    if (hybridMatch) return [1, Number(hybridMatch[1]), normalized];

    const ironMatch = normalized.match(/^(\d+)i$/);
    if (ironMatch) return [2, Number(ironMatch[1]), normalized];

    if (normalized === 'pw') return [3, 46, normalized];
    if (normalized === 'gw' || normalized === 'aw') return [3, 50, normalized];
    if (normalized === 'sd' || normalized === 'sw') return [3, 56, normalized];
    if (normalized === 'lw') return [3, 60, normalized];
    const loftMatch = normalized.match(/^(\d{2})$/);
    if (loftMatch) return [3, Number(loftMatch[1]), normalized];

    if (normalized === 'pt' || normalized === 'putter') return [4, 0, normalized];

    return [5, 0, normalized];
}

export function compareClubs(a: string, b: string): number {
    const [groupA, orderA, nameA] = clubSortKey(a);
    const [groupB, orderB, nameB] = clubSortKey(b);
    if (groupA !== groupB) return groupA - groupB;
    if (orderA !== orderB) return orderA - orderB;
    return nameA.localeCompare(nameB);
}

// Minimum number of shots for a club before statistical outlier filtering is applied.
// Below this threshold, quartiles are unreliable and all valid shots are kept.
export const OUTLIER_MIN_SAMPLES = 4;

// Tukey fence multiplier for IQR-based outlier detection (Q1 - k*IQR .. Q3 + k*IQR).
export const OUTLIER_IQR_MULTIPLIER = 1.5;

// Minimum effective IQR (yards) so tight clusters do not discard normal golf dispersion
// (with multiplier 1.5, guarantees at least ±30 yards around [Q1, Q3]).
export const OUTLIER_MIN_IQR = 20;

export interface OutlierBounds {
    lower: number;
    upper: number;
}

// Linear-interpolation percentile (R-7) on a non-empty ascending-sorted array.
function percentile(sorted: number[], p: number): number {
    const index = (sorted.length - 1) * p;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    if (lower === upper) return sorted[lower];
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

// Computes Tukey IQR outlier bounds for a club's shot distances.
// Returns null when there are fewer than OUTLIER_MIN_SAMPLES shots.
export function computeOutlierBounds(distances: number[]): OutlierBounds | null {
    if (distances.length < OUTLIER_MIN_SAMPLES) return null;

    const sorted = [...distances].sort((a, b) => a - b);
    const q1 = percentile(sorted, 0.25);
    const q3 = percentile(sorted, 0.75);
    const effectiveIqr = Math.max(q3 - q1, OUTLIER_MIN_IQR);

    return {
        lower: q1 - OUTLIER_IQR_MULTIPLIER * effectiveIqr,
        upper: q3 + OUTLIER_IQR_MULTIPLIER * effectiveIqr,
    };
}

// P-07: best (max) distance per club across the last `window` rounds, plus
// average distance and shot count across the last `avgWindow` rounds.
// Only finished rounds that completed all 18 holes are considered.
// Statistical outliers per club (IQR over the club's window) are excluded from
// both the max and the average.
export function historicalMaxDistanceByClub(
    rounds: Round[],
    course?: Hole[],
    window: number = MAX_DISTANCE_WINDOW,
    avgWindow: number = AVG_DISTANCE_WINDOW
): HistoricalClubDistance[] {
    const eligible = rounds.filter(round => round.isFinished && isCompleteRound(round, course));
    const recent = recentRounds(eligible, window);
    const recentForAvg = recentRounds(eligible, avgWindow);
    const recentMaxIds = new Set(recent.map(r => r.id));
    const recentAvgIds = new Set(recentForAvg.map(r => r.id));
    const recentPool = recentRounds(eligible, Math.max(window, avgWindow));

    interface ClubShotSample {
        distance: number;
        date: Date;
        holeNumber: number;
        inMaxWindow: boolean;
        inAvgWindow: boolean;
    }

    const shotsByClub = new Map<string, ClubShotSample[]>();

    recentPool.forEach(round => {
        const inMaxWindow = recentMaxIds.has(round.id);
        const inAvgWindow = recentAvgIds.has(round.id);
        Object.values(round.scores).forEach(score => {
            (score.approachShotsDetails || []).forEach(shot => {
                if (!isDistanceStatShot(shot)) return;

                let list = shotsByClub.get(shot.club);
                if (!list) {
                    list = [];
                    shotsByClub.set(shot.club, list);
                }
                list.push({
                    distance: shot.distance,
                    date: round.date,
                    holeNumber: score.holeNumber,
                    inMaxWindow,
                    inAvgWindow,
                });
            });
        });
    });

    const results: HistoricalClubDistance[] = [];

    shotsByClub.forEach((samples, club) => {
        const bounds = computeOutlierBounds(samples.map(s => s.distance));
        const inliers = bounds
            ? samples.filter(s => s.distance >= bounds.lower && s.distance <= bounds.upper)
            : samples;

        let best: ClubShotSample | undefined;
        let avgSum = 0;
        let avgCount = 0;

        inliers.forEach(sample => {
            if (sample.inMaxWindow && (best === undefined || sample.distance > best.distance)) {
                best = sample;
            }
            if (sample.inAvgWindow) {
                avgSum += sample.distance;
                avgCount += 1;
            }
        });

        if (!best) return;

        results.push({
            club,
            distance: Math.round(best.distance),
            date: best.date,
            holeNumber: best.holeNumber,
            averageDistance: avgCount > 0 ? Math.round(avgSum / avgCount) : null,
            shotCount: avgCount,
        });
    });

    return results.sort((a, b) => compareClubs(a.club, b.club));
}

// Minimum distance to the hole (in yards) for club suggestions. Below this
// threshold, club selection depends more on lie, green contour, and shot shape
// than raw yardage.
export const MIN_SUGGESTION_DISTANCE = 60;

export interface ClubSuggestion {
    club: string;
    averageDistance: number;
    shotCount: number;
}

function isNonFairwayClub(club: string): boolean {
    const normalized = club.trim().toLowerCase();
    return (
        normalized === '1w' ||
        normalized === 'dr' ||
        normalized === 'driver' ||
        normalized === 'pt' ||
        normalized === 'putter' ||
        normalized === 'lostball'
    );
}

// Suggests the club from `bagClubs` whose recent average distance (from the
// last `AVG_DISTANCE_WINDOW` rounds across all courses) is closest to
// `distanceToHole`. Returns null below `MIN_SUGGESTION_DISTANCE` or when no
// eligible club has a recent average distance. Excludes non-fairway clubs
// (Driver, Putter, LostBall).
export function suggestClubForDistance(
    distanceToHole: number | null | undefined,
    clubStats: HistoricalClubDistance[],
    bagClubs: string[]
): ClubSuggestion | null {
    if (distanceToHole == null || distanceToHole < MIN_SUGGESTION_DISTANCE) {
        return null;
    }

    const bagSet = new Set(bagClubs);
    const candidates = clubStats.filter(
        item =>
            item.averageDistance !== null &&
            !isNonFairwayClub(item.club) &&
            bagSet.has(item.club)
    );

    if (candidates.length === 0) {
        return null;
    }

    let best = candidates[0];
    let bestDiff = Math.abs(best.averageDistance! - distanceToHole);

    for (let i = 1; i < candidates.length; i++) {
        const candidate = candidates[i];
        const diff = Math.abs(candidate.averageDistance! - distanceToHole);

        if (
            diff < bestDiff ||
            (diff === bestDiff &&
                (candidate.averageDistance! > best.averageDistance! ||
                    (candidate.averageDistance === best.averageDistance &&
                        compareClubs(candidate.club, best.club) < 0)))
        ) {
            best = candidate;
            bestDiff = diff;
        }
    }

    return {
        club: best.club,
        averageDistance: best.averageDistance!,
        shotCount: best.shotCount,
    };
}

export const FAIRWAY_GROUP_SIZE = 5;
export const FAIRWAY_GROUP_COUNT = 3;

export interface FairwayHitGroup {
    groupNumber: number;
    roundsCount: number;
    hits: number;
    opportunities: number;
    percentage: number;
    startDate: Date;
    endDate: Date;
}

export interface FairwayHitProgression {
    groups: FairwayHitGroup[];
    totalRoundsConsidered: number;
}

interface RoundFairwaySummary {
    hits: number;
    opportunities: number;
}

function roundFairwayStats(round: Round, course?: Hole[]): RoundFairwaySummary | null {
    const courseHoles = getCourseForRound(round, course);
    const fairwayHoles = courseHoles.filter(hole => hole.par >= 4);

    // Exclude legacy rounds that predate fairwayHit tracking on par 4+ tee shots.
    const hasTrackedFairway = fairwayHoles.some(hole => {
        const firstShot = round.scores[hole.number]?.approachShotsDetails?.[0];
        return typeof firstShot?.fairwayHit === 'boolean';
    });
    if (!hasTrackedFairway) return null;

    let hits = 0;
    let opportunities = 0;

    fairwayHoles.forEach(hole => {
        const firstShot = round.scores[hole.number]?.approachShotsDetails?.[0];
        if (typeof firstShot?.fairwayHit === 'boolean') {
            opportunities += 1;
            if (firstShot.fairwayHit) {
                hits += 1;
            }
        } else if (firstShot?.club === 'LostBall') {
            opportunities += 1;
        }
    });

    if (opportunities === 0) return null;
    return { hits, opportunities };
}

// Fairway hit progression across the last `groupCount` groups of `groupSize` rounds
// (default: last 3 groups of 5 rounds = up to 15 rounds).
// Only finished, complete 18-hole rounds with fairway tracking are considered.
// Groups are chunked from newest rounds outward so the latest group always reflects
// the most recent `groupSize` rounds, then returned oldest-to-newest for progression.
export function fairwayHitProgression(
    rounds: Round[],
    course?: Hole[],
    groupSize: number = FAIRWAY_GROUP_SIZE,
    groupCount: number = FAIRWAY_GROUP_COUNT
): FairwayHitProgression {
    if (groupSize <= 0 || groupCount <= 0) {
        return { groups: [], totalRoundsConsidered: 0 };
    }

    const eligible = rounds
        .filter(round => round.isFinished && isCompleteRound(round, course))
        .map(round => ({ round, summary: roundFairwayStats(round, course) }))
        .filter((entry): entry is { round: Round; summary: RoundFairwaySummary } => entry.summary !== null);

    const recent = [...eligible]
        .sort((a, b) => b.round.date.getTime() - a.round.date.getTime())
        .slice(0, groupSize * groupCount);

    if (recent.length === 0) {
        return { groups: [], totalRoundsConsidered: 0 };
    }

    const chunks: (typeof recent)[] = [];
    for (let i = 0; i < recent.length && chunks.length < groupCount; i += groupSize) {
        chunks.push(recent.slice(i, i + groupSize));
    }

    const chronologicalChunks = chunks.reverse();

    const groups: FairwayHitGroup[] = chronologicalChunks.map((chunk, index) => {
        const hits = chunk.reduce((sum, entry) => sum + entry.summary.hits, 0);
        const opportunities = chunk.reduce((sum, entry) => sum + entry.summary.opportunities, 0);
        return {
            groupNumber: index + 1,
            roundsCount: chunk.length,
            hits,
            opportunities,
            percentage: roundToDecimal((hits / opportunities) * 100),
            startDate: chunk[chunk.length - 1].round.date,
            endDate: chunk[0].round.date,
        };
    });

    return {
        groups,
        totalRoundsConsidered: recent.length,
    };
}
