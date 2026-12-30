import { describe, it, expect } from 'vitest';
import { countLostBalls, maxDistanceByClub, clubDistanceStatsByRound, validShotsSummary, calculateEstimatedHandicap, calculateHandicapBreakdown, calculateHandicapHistory, scoreDifferential, adjustedGrossScore, averageLostBalls, computeOutlierBounds, historicalMaxDistanceByClub, suggestClubForDistance, fairwayHitProgression, MIN_SUGGESTION_DISTANCE } from '../stats';
import type { HistoricalClubDistance } from '../stats';
import { COURSE_DATA } from '../../data/course';
import type { HoleScore, Round, ShotDetail } from '../../types';

const makeShot = (club: ShotDetail['club'], distance?: number, isRepresentative = true): ShotDetail => ({
    club,
    distance,
    timestamp: Date.now(),
    isRepresentative,
    location: { latitude: -34.5, longitude: -58.5, accuracy: 5 },
});

const makeRound = (id: string, date: Date, scores: Record<number, HoleScore>, isFinished = true): Round => ({
    id,
    date,
    scores,
    currentHoleIndex: 0,
    isFinished,
});

const atParScores = (): Record<number, HoleScore> => {
    const scores: Record<number, HoleScore> = {};
    COURSE_DATA.forEach(hole => {
        scores[hole.number] = { holeNumber: hole.number, approachShots: hole.par - 1, putts: 1 };
    });
    return scores;
};

// Build a full 18-hole round `over` strokes over par, distributing +1 across the
// first `over` holes (so no hole exceeds net double bogey).
const overParRound = (id: string, date: Date, over: number): Round => {
    const scores = atParScores();
    let remaining = over;
    for (const hole of COURSE_DATA) {
        if (remaining <= 0) break;
        scores[hole.number] = { ...scores[hole.number], approachShots: scores[hole.number].approachShots + 1 };
        remaining--;
    }
    return makeRound(id, date, scores);
};

describe('countLostBalls', () => {
  it('returns 0 for empty scores', () => {
    expect(countLostBalls({})).toBe(0);
  });

  it('counts LostBall shots across multiple holes and ignores other clubs', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 3,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 140),
          makeShot('LostBall'),
        ],
      },
      2: {
        holeNumber: 2,
        approachShots: 2,
        putts: 1,
        approachShotsDetails: [
          makeShot('LostBall'),
          makeShot('Pw', 90),
          makeShot('LostBall'),
        ],
      },
    };
    expect(countLostBalls(scores)).toBe(3);
  });
});

describe('maxDistanceByClub', () => {
  it('returns empty for empty scores', () => {
    expect(maxDistanceByClub({})).toEqual([]);
  });

  it('returns per-club max distance, excluding LostBall and missing distances', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 4,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 120),
          makeShot('7i', 150), // max for 7i
          makeShot('LostBall'),
          makeShot('Pw', 80),
          makeShot('3w'), // no distance -> excluded
        ],
      },
      2: {
        holeNumber: 2,
        approachShots: 2,
        putts: 1,
        approachShotsDetails: [
          makeShot('3w', 210),
        ],
      },
    };

    const result = maxDistanceByClub(scores);
    expect(result).toEqual([
      { club: '3w', distance: 210 },
      { club: '7i', distance: 150 },
      { club: 'Pw', distance: 80 },
    ]);
  });

  it('sorts descending by distance', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 3,
        putts: 2,
        approachShotsDetails: [
          makeShot('Pw', 70),
          makeShot('3w', 200),
          makeShot('7i', 130),
        ],
      },
    };

    const result = maxDistanceByClub(scores);
    expect(result.map(r => r.club)).toEqual(['3w', '7i', 'Pw']);
  });

  it('only includes shots marked as representative (STATS)', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 4,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 150, true),
          makeShot('7i', 200, false),
          { club: 'Pw', distance: 90, timestamp: Date.now() },
        ],
      },
    };

    expect(maxDistanceByClub(scores)).toEqual([{ club: '7i', distance: 150 }]);
  });

  it('excludes shots whose GPS accuracy exceeds 20m', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 3,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 140),
          { ...makeShot('3w', 600), location: { latitude: -34.5, longitude: -58.5, accuracy: 98 } },
          { ...makeShot('5i', 180), location: { latitude: -34.5, longitude: -58.5, accuracy: 20 } },
        ],
      },
    };

    // 3w 600y is rejected (accuracy 98 > 20); 5i at exactly 20 and 7i (accuracy 5) are kept.
    expect(maxDistanceByClub(scores)).toEqual([
      { club: '5i', distance: 180 },
      { club: '7i', distance: 140 },
    ]);
  });

  it('excludes shots with no accuracy (legacy rounds)', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 2,
        putts: 2,
        approachShotsDetails: [
          { ...makeShot('7i', 150), location: { latitude: -34.5, longitude: -58.5 } },
          makeShot('Pw', 100),
        ],
      },
    };

    // 7i has a location but no accuracy -> excluded; Pw (accuracy 5) is kept.
    expect(maxDistanceByClub(scores)).toEqual([{ club: 'Pw', distance: 100 }]);
  });

  it('excludes shots over 290 yards', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 3,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 150),
          makeShot('3w', 320),
          makeShot('1w', 290),
        ],
      },
    };

    // 3w 320y is rejected (over 290); 1w at exactly 290 and 7i are kept.
    expect(maxDistanceByClub(scores)).toEqual([
      { club: '1w', distance: 290 },
      { club: '7i', distance: 150 },
    ]);
  });
});

describe('scoreDifferential', () => {
  it('defaults to slope 113 and pcc 0, so differential = ags - course rating', () => {
    expect(scoreDifferential(84, 72)).toBeCloseTo(12, 5);
  });

  it('scales by slope rating', () => {
    expect(scoreDifferential(84, 72, 120)).toBeCloseTo(11.3, 5);
  });

  it('subtracts PCC', () => {
    expect(scoreDifferential(84, 72, 113, 2)).toBeCloseTo(10, 5);
  });
});

describe('adjustedGrossScore', () => {
  it('caps a blow-up hole at net double bogey (par + 2)', () => {
    const scores = atParScores();
    scores[1] = { holeNumber: 1, approachShots: 10, putts: 2 }; // 12 on par 4 -> capped to 6
    const round = makeRound('1', new Date('2026-01-01'), scores);
    expect(adjustedGrossScore(round, COURSE_DATA)).toBe(75); // 6 + 69
  });

  it('leaves scores under the cap untouched', () => {
    const round = overParRound('1', new Date('2026-01-01'), 3);
    expect(adjustedGrossScore(round, COURSE_DATA)).toBe(76); // 73 + 3
  });
});

describe('calculateEstimatedHandicap', () => {
  it('returns null when there are fewer than 3 complete 18-hole rounds', () => {
    expect(calculateEstimatedHandicap([], COURSE_DATA)).toBeNull();
    expect(calculateEstimatedHandicap([overParRound('1', new Date('2026-01-01'), 5)], COURSE_DATA)).toBeNull();
  });

  it('uses the best differential and applies the WHS adjustment for 3 rounds', () => {
    const rounds = [
      overParRound('r1', new Date('2026-01-01'), 14),
      overParRound('r2', new Date('2026-02-01'), 12),
      overParRound('r3', new Date('2026-03-01'), 10),
    ];
    // 3 rounds -> best 1, adjustment -2.0: 10 - 2 = 8
    expect(calculateEstimatedHandicap(rounds, COURSE_DATA)).toBe(8);
  });

  it('averages the best 8 of the last 20 differentials', () => {
    const rounds = Array.from({ length: 20 }, (_, i) =>
      overParRound(`r${i + 1}`, new Date(2026, 0, i + 1), i + 1)
    );
    // best 8: differentials 1..8 -> average 4.5
    expect(calculateEstimatedHandicap(rounds, COURSE_DATA)).toBe(4.5);
  });
});

describe('calculateHandicapBreakdown', () => {
  it('returns null handicap and empty rounds when there are no 18-hole rounds', () => {
    const result = calculateHandicapBreakdown([], COURSE_DATA);
    expect(result.handicap).toBeNull();
    expect(result.rounds).toEqual([]);
    expect(result.usedCount).toBe(0);
    expect(result.adjustment).toBe(0);
    expect(result.averageDifferential).toBeNull();
  });

  it('returns rounds newest-first and flags the ones used in the index', () => {
    const rounds = [
      overParRound('r1', new Date('2026-01-01'), 14),
      overParRound('r2', new Date('2026-02-01'), 12),
      overParRound('r3', new Date('2026-03-01'), 10),
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);

    expect(result.handicap).toBe(8);
    expect(result.usedCount).toBe(1);
    expect(result.adjustment).toBe(2);
    expect(result.averageDifferential).toBe(10);
    expect(result.rounds.map(r => r.id)).toEqual(['r3', 'r2', 'r1']);
    expect(result.rounds.filter(r => r.usedInIndex).map(r => r.id)).toEqual(['r3']);
  });

  it('caps blow-up holes when computing the adjusted gross score', () => {
    const scores = atParScores();
    scores[1] = { holeNumber: 1, approachShots: 10, putts: 2 }; // 12 -> capped to 6
    const blowup = makeRound('blow', new Date('2026-01-01'), scores);
    const rounds = [
      blowup,
      overParRound('p2', new Date('2026-02-01'), 10),
      overParRound('p3', new Date('2026-03-01'), 12),
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);
    const blow = result.rounds.find(r => r.id === 'blow')!;

    expect(blow.grossScore).toBe(81); // 12 + 69
    expect(blow.adjustedGrossScore).toBe(75); // 6 + 69
    expect(blow.differential).toBe(2); // 75 - 73
  });

  it('wrapper agrees with the breakdown', () => {
    const rounds = [
      overParRound('a', new Date('2026-01-01'), 8),
      overParRound('b', new Date('2026-02-01'), 9),
      overParRound('c', new Date('2026-03-01'), 10),
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);
    expect(result.handicap).toBe(6); // best 1 (8) - 2 = 6
    expect(calculateEstimatedHandicap(rounds, COURSE_DATA)).toBe(result.handicap);
  });

  it('excludes finished rounds with fewer than 18 holes', () => {
    const partialScores: Record<number, HoleScore> = {};
    COURSE_DATA.slice(0, 9).forEach(hole => {
      partialScores[hole.number] = { holeNumber: hole.number, approachShots: hole.par - 1, putts: 1 };
    });
    const partial = makeRound('partial', new Date('2026-01-01'), partialScores, true);
    const rounds = [
      partial,
      overParRound('a', new Date('2026-02-01'), 10),
      overParRound('b', new Date('2026-03-01'), 12),
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);

    // the 9-hole round is ignored; only 2 complete rounds remain -> no index yet
    expect(result.rounds.map(r => r.id)).toEqual(['b', 'a']);
    expect(result.handicap).toBeNull();
    expect(result.usedCount).toBe(0);
  });

  it('includes a complete 18-hole round even when not manually finished', () => {
    const notFinished = { ...overParRound('a', new Date('2026-01-01'), 8), isFinished: false };
    const rounds = [
      notFinished,
      overParRound('b', new Date('2026-02-01'), 9),
      overParRound('c', new Date('2026-03-01'), 10),
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);

    expect(result.rounds).toHaveLength(3);
    expect(result.rounds.map(r => r.id)).toEqual(['c', 'b', 'a']);
    expect(result.handicap).toBe(6); // best 1 (8) - 2 = 6
  });

  it('excludes rounds played at Goodyear Golf Club (courseId "4")', () => {
    const goodyearRound = { ...overParRound('gy', new Date('2026-03-15'), 5), courseId: '4' };
    const rounds = [
      overParRound('a', new Date('2026-01-01'), 8),
      overParRound('b', new Date('2026-02-01'), 9),
      goodyearRound,
    ];
    const result = calculateHandicapBreakdown(rounds, COURSE_DATA);

    // Goodyear round is excluded, leaving only 2 eligible rounds -> handicap is null
    expect(result.rounds.map(r => r.id)).toEqual(['b', 'a']);
    expect(result.handicap).toBeNull();
    expect(result.usedCount).toBe(0);
  });
});

describe('averageLostBalls (P-06)', () => {
  // Builds a finished, complete 18-hole round with `lost` LostBall shots on hole 1.
  const finishedRoundWithLostBalls = (id: string, date: Date, lost: number, isFinished = true): Round => {
    const scores = atParScores();
    if (lost > 0) {
      scores[1] = {
        ...scores[1],
        approachShots: scores[1].approachShots + lost,
        approachShotsDetails: Array.from({ length: lost }, () => makeShot('LostBall')),
      };
    }
    return makeRound(id, date, scores, isFinished);
  };

  it('returns null when there are no rounds', () => {
    expect(averageLostBalls([], COURSE_DATA)).toBeNull();
  });

  it('averages lost balls over the last 5 rounds (newest first)', () => {
    const rounds = [
      finishedRoundWithLostBalls('r1', new Date('2026-01-01'), 2),
      finishedRoundWithLostBalls('r2', new Date('2026-02-01'), 0),
      finishedRoundWithLostBalls('r3', new Date('2026-03-01'), 4),
      finishedRoundWithLostBalls('r4', new Date('2026-04-01'), 1),
      finishedRoundWithLostBalls('r5', new Date('2026-05-01'), 3),
    ];
    const result = averageLostBalls(rounds, COURSE_DATA);
    expect(result).not.toBeNull();
    expect(result!.totalLostBalls).toBe(10);
    expect(result!.roundsConsidered).toBe(5);
    expect(result!.average).toBe(2);
  });

  it('considers only the most recent 5 rounds when more exist', () => {
    // 6 rounds; the oldest (2 lost balls) must be excluded from the window.
    const rounds = [
      finishedRoundWithLostBalls('old', new Date('2026-01-01'), 2),
      finishedRoundWithLostBalls('r1', new Date('2026-02-01'), 0),
      finishedRoundWithLostBalls('r2', new Date('2026-03-01'), 0),
      finishedRoundWithLostBalls('r3', new Date('2026-04-01'), 0),
      finishedRoundWithLostBalls('r4', new Date('2026-05-01'), 0),
      finishedRoundWithLostBalls('r5', new Date('2026-06-01'), 0),
    ];
    const result = averageLostBalls(rounds, COURSE_DATA);
    expect(result!.roundsConsidered).toBe(5);
    expect(result!.totalLostBalls).toBe(0);
  });

  it('averages over fewer rounds when fewer than 5 exist', () => {
    const rounds = [
      finishedRoundWithLostBalls('r1', new Date('2026-01-01'), 2),
      finishedRoundWithLostBalls('r2', new Date('2026-02-01'), 4),
    ];
    const result = averageLostBalls(rounds, COURSE_DATA);
    expect(result!.roundsConsidered).toBe(2);
    expect(result!.average).toBe(3);
  });

  it('excludes rounds that are not finished', () => {
    const rounds = [
      finishedRoundWithLostBalls('unfinished', new Date('2026-01-01'), 4, false),
      finishedRoundWithLostBalls('finished', new Date('2026-02-01'), 2),
    ];
    const result = averageLostBalls(rounds, COURSE_DATA);
    expect(result!.roundsConsidered).toBe(1);
    expect(result!.totalLostBalls).toBe(2);
    expect(result!.average).toBe(2);
  });

  it('excludes finished rounds that did not complete 18 holes', () => {
    const partialScores: Record<number, HoleScore> = {};
    COURSE_DATA.slice(0, 9).forEach(hole => {
      partialScores[hole.number] = { holeNumber: hole.number, approachShots: hole.par - 1, putts: 1 };
    });
    const partial = makeRound('partial', new Date('2026-01-01'), partialScores, true);
    const rounds = [
      partial,
      finishedRoundWithLostBalls('full', new Date('2026-02-01'), 3),
    ];
    const result = averageLostBalls(rounds, COURSE_DATA);
    expect(result!.roundsConsidered).toBe(1);
    expect(result!.totalLostBalls).toBe(3);
  });
});

describe('historicalMaxDistanceByClub (P-07)', () => {
  // Builds a finished, complete 18-hole round with `shots` on hole 1.
  const roundWithDistances = (id: string, date: Date, shots: ShotDetail[], isFinished = true): Round => {
    const scores = atParScores();
    scores[1] = {
      ...scores[1],
      approachShotsDetails: shots,
    };
    return makeRound(id, date, scores, isFinished);
  };

  it('returns empty when there are no rounds', () => {
    expect(historicalMaxDistanceByClub([], COURSE_DATA)).toEqual([]);
  });

  it('merges the per-club max distance across rounds, with date, hole, recent average and shot count', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [makeShot('7i', 140), makeShot('Pw', 80)]),
      roundWithDistances('r2', new Date('2026-02-01'), [makeShot('7i', 155), makeShot('3w', 210)]),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: '3w', distance: 210, date: new Date('2026-02-01'), holeNumber: 1, averageDistance: 210, shotCount: 1 },
      { club: '7i', distance: 155, date: new Date('2026-02-01'), holeNumber: 1, averageDistance: 148, shotCount: 2 },
      { club: 'Pw', distance: 80, date: new Date('2026-01-01'), holeNumber: 1, averageDistance: 80, shotCount: 1 },
    ]);
  });

  it('only counts representative shots (STATS)', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [
        makeShot('7i', 150, true),
        makeShot('7i', 220, false),
      ]),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: '7i', distance: 150, date: new Date('2026-01-01'), holeNumber: 1, averageDistance: 150, shotCount: 1 },
    ]);
  });

  it('records the round date and hole number of the max distance shot', () => {
    const scores1 = atParScores();
    scores1[3] = { ...scores1[3], approachShotsDetails: [makeShot('7i', 140)] }; // hole 3
    const scores2 = atParScores();
    scores2[5] = { ...scores2[5], approachShotsDetails: [makeShot('7i', 160)] }; // hole 5, later date
    const rounds = [
      makeRound('r1', new Date('2026-01-01'), scores1, true),
      makeRound('r2', new Date('2026-02-01'), scores2, true),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: '7i', distance: 160, date: new Date('2026-02-01'), holeNumber: 5, averageDistance: 150, shotCount: 2 },
    ]);
  });

  it('excludes shots whose GPS accuracy exceeds 20m', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [
        makeShot('7i', 140),
        { ...makeShot('3w', 600), location: { latitude: -34.5, longitude: -58.5, accuracy: 98 } },
      ]),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: '7i', distance: 140, date: new Date('2026-01-01'), holeNumber: 1, averageDistance: 140, shotCount: 1 },
    ]);
  });

  it('excludes shots with no accuracy (legacy rounds)', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [
        { ...makeShot('7i', 150), location: { latitude: -34.5, longitude: -58.5 } },
        makeShot('Pw', 100),
      ]),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: 'Pw', distance: 100, date: new Date('2026-01-01'), holeNumber: 1, averageDistance: 100, shotCount: 1 },
    ]);
  });

  it('excludes shots over 290 yards', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [
        makeShot('3w', 320),
        makeShot('7i', 150),
      ]),
    ];
    expect(historicalMaxDistanceByClub(rounds, COURSE_DATA)).toEqual([
      { club: '7i', distance: 150, date: new Date('2026-01-01'), holeNumber: 1, averageDistance: 150, shotCount: 1 },
    ]);
  });

  it('considers only the last 10 rounds for max and last 5 rounds for average and shot count', () => {
    // 11 rounds; the oldest round (300y 3w) must be excluded.
    const rounds = [
      roundWithDistances('old', new Date('2026-01-01'), [makeShot('3w', 300)]),
      ...Array.from({ length: 10 }, (_, i) =>
        roundWithDistances(`r${i + 1}`, new Date(2026, 1, i + 1), [makeShot('7i', 140)])
      ),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      { club: '7i', distance: 140, date: new Date(2026, 1, 10), holeNumber: 1, averageDistance: 140, shotCount: 5 },
    ]);
  });

  it('computes average and shot count strictly over the last 5 rounds even when max is older', () => {
    const rounds = [
      // Round 6 (oldest within 10-round window, outside 5-round avg window)
      roundWithDistances('r1', new Date(2026, 1, 1), [makeShot('7i', 180), makeShot('5i', 195)]),
      // Last 5 rounds
      roundWithDistances('r2', new Date(2026, 1, 2), [makeShot('7i', 140)]),
      roundWithDistances('r3', new Date(2026, 1, 3), [makeShot('7i', 150)]),
      roundWithDistances('r4', new Date(2026, 1, 4), [makeShot('7i', 150)]),
      roundWithDistances('r5', new Date(2026, 1, 5), [makeShot('7i', 160)]),
      roundWithDistances('r6', new Date(2026, 1, 6), [makeShot('7i', 150)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      // 5i was only hit in round 6 -> appears in max table, but averageDistance is null and shotCount is 0
      { club: '5i', distance: 195, date: new Date(2026, 1, 1), holeNumber: 1, averageDistance: null, shotCount: 0 },
      // 7i max is 180 from round 6, average over last 5 rounds is (140+150+150+160+150)/5 = 150 with 5 shots
      { club: '7i', distance: 180, date: new Date(2026, 1, 1), holeNumber: 1, averageDistance: 150, shotCount: 5 },
    ]);
  });

  it('sorts clubs in standard golf bag order (1W, 3W, 5h, 4i..9i, Pw, SD, 60)', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-02-01'), [
        makeShot('60', 65),
        makeShot('7i', 150),
        makeShot('1W', 235),
        makeShot('SD', 85),
        makeShot('5h', 185),
        makeShot('Pw', 110),
        makeShot('3W', 210),
        makeShot('9i', 125),
        makeShot('4i', 175),
        makeShot('8i', 138),
        makeShot('6i', 160),
        makeShot('5i', 168),
      ]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result.map(r => r.club)).toEqual([
      '1W', '3W', '5h', '4i', '5i', '6i', '7i', '8i', '9i', 'Pw', 'SD', '60',
    ]);
  });

  it('excludes rounds that are not finished', () => {
    const rounds = [
      roundWithDistances('unfinished', new Date('2026-01-01'), [makeShot('3w', 300)], false),
      roundWithDistances('finished', new Date('2026-02-01'), [makeShot('7i', 140)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      { club: '7i', distance: 140, date: new Date('2026-02-01'), holeNumber: 1, averageDistance: 140, shotCount: 1 },
    ]);
  });

  it('excludes finished rounds that did not complete 18 holes', () => {
    const partialScores: Record<number, HoleScore> = {};
    COURSE_DATA.slice(0, 9).forEach(hole => {
      partialScores[hole.number] = { holeNumber: hole.number, approachShots: hole.par - 1, putts: 1 };
    });
    partialScores[1] = {
      ...partialScores[1],
      approachShotsDetails: [makeShot('3w', 300)],
    };
    const partial = makeRound('partial', new Date('2026-01-01'), partialScores, true);
    const rounds = [
      partial,
      roundWithDistances('full', new Date('2026-02-01'), [makeShot('7i', 140)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      { club: '7i', distance: 140, date: new Date('2026-02-01'), holeNumber: 1, averageDistance: 140, shotCount: 1 },
    ]);
  });

  it('excludes extreme high outliers (e.g. 211y SD) from both max and average', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [makeShot('SD', 70)]),
      roundWithDistances('r2', new Date('2026-02-01'), [makeShot('SD', 75)]),
      roundWithDistances('r3', new Date('2026-03-01'), [makeShot('SD', 80)]),
      roundWithDistances('r4', new Date('2026-04-01'), [makeShot('SD', 82)]),
      roundWithDistances('r5', new Date('2026-05-01'), [makeShot('SD', 211)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    // 211y is rejected; remaining [70, 75, 80, 82] -> max 82, avg 77, shotCount 4
    expect(result).toEqual([
      { club: 'SD', distance: 82, date: new Date('2026-04-01'), holeNumber: 1, averageDistance: 77, shotCount: 4 },
    ]);
  });

  it('excludes extreme low outliers (e.g. topped 15y 7i) from average and shot count', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [makeShot('7i', 140)]),
      roundWithDistances('r2', new Date('2026-02-01'), [makeShot('7i', 145)]),
      roundWithDistances('r3', new Date('2026-03-01'), [makeShot('7i', 150)]),
      roundWithDistances('r4', new Date('2026-04-01'), [makeShot('7i', 155)]),
      roundWithDistances('r5', new Date('2026-05-01'), [makeShot('7i', 15)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    // 15y is rejected; remaining [140, 145, 150, 155] -> max 155, avg 148, shotCount 4
    expect(result).toEqual([
      { club: '7i', distance: 155, date: new Date('2026-04-01'), holeNumber: 1, averageDistance: 148, shotCount: 4 },
    ]);
  });

  it('keeps all shots when a club has fewer than 4 samples', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [makeShot('SD', 75)]),
      roundWithDistances('r2', new Date('2026-02-01'), [makeShot('SD', 80)]),
      roundWithDistances('r3', new Date('2026-03-01'), [makeShot('SD', 211)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      { club: 'SD', distance: 211, date: new Date('2026-03-01'), holeNumber: 1, averageDistance: 122, shotCount: 3 },
    ]);
  });

  it('keeps normal dispersion on tight clusters thanks to minimum IQR floor', () => {
    const rounds = [
      roundWithDistances('r1', new Date('2026-01-01'), [makeShot('SD', 80)]),
      roundWithDistances('r2', new Date('2026-02-01'), [makeShot('SD', 80)]),
      roundWithDistances('r3', new Date('2026-03-01'), [makeShot('SD', 80)]),
      roundWithDistances('r4', new Date('2026-04-01'), [makeShot('SD', 80)]),
      roundWithDistances('r5', new Date('2026-05-01'), [makeShot('SD', 95)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    expect(result).toEqual([
      { club: 'SD', distance: 95, date: new Date('2026-05-01'), holeNumber: 1, averageDistance: 83, shotCount: 5 },
    ]);
  });

  it('uses the 10-round pool to filter an outlier that is the only shot in the 5-round average window', () => {
    const rounds = [
      // Rounds 6..9 (inside 10-round max window, outside 5-round avg window)
      roundWithDistances('r1', new Date(2026, 0, 1), [makeShot('SD', 75)]),
      roundWithDistances('r2', new Date(2026, 0, 2), [makeShot('SD', 78)]),
      roundWithDistances('r3', new Date(2026, 0, 3), [makeShot('SD', 80)]),
      roundWithDistances('r4', new Date(2026, 0, 4), [makeShot('SD', 82)]),
      // Last 5 rounds: only one SD shot, which is a 211y outlier
      roundWithDistances('r5', new Date(2026, 0, 5), [makeShot('7i', 150)]),
      roundWithDistances('r6', new Date(2026, 0, 6), [makeShot('7i', 150)]),
      roundWithDistances('r7', new Date(2026, 0, 7), [makeShot('7i', 150)]),
      roundWithDistances('r8', new Date(2026, 0, 8), [makeShot('7i', 150)]),
      roundWithDistances('r9', new Date(2026, 0, 9), [makeShot('SD', 211)]),
    ];
    const result = historicalMaxDistanceByClub(rounds, COURSE_DATA);
    const sd = result.find(r => r.club === 'SD');
    expect(sd).toEqual({
      club: 'SD',
      distance: 82,
      date: new Date(2026, 0, 4),
      holeNumber: 1,
      averageDistance: null,
      shotCount: 0,
    });
  });
});

describe('computeOutlierBounds', () => {
  it('returns null when fewer than 4 samples are provided', () => {
    expect(computeOutlierBounds([])).toBeNull();
    expect(computeOutlierBounds([80, 85, 211])).toBeNull();
  });

  it('applies minimum IQR floor for tight clusters', () => {
    // Q1 = 80, Q3 = 80, raw IQR = 0 -> effective IQR = 20 -> [50, 110]
    expect(computeOutlierBounds([80, 80, 80, 80])).toEqual({ lower: 50, upper: 110 });
  });

  it('uses actual IQR when spread exceeds the minimum floor', () => {
    // Sorted: [160, 180, 200, 220, 240] -> Q1 = 180, Q3 = 220, IQR = 40 -> [120, 280]
    expect(computeOutlierBounds([240, 160, 200, 220, 180])).toEqual({ lower: 120, upper: 280 });
  });
});

describe('clubDistanceStatsByRound', () => {
  it('returns empty array for empty scores', () => {
    expect(clubDistanceStatsByRound({})).toEqual([]);
  });

  it('computes shotsCount, maxDistance, and avgDistance per club for valid stat shots', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 5,
        putts: 2,
        approachShotsDetails: [
          makeShot('7i', 140, true),
          makeShot('7i', 150, true),
          makeShot('7i', 90, false), // not representative -> excluded
          makeShot('LostBall', 100, true), // LostBall -> excluded
          makeShot('Pt', 10, true), // Putter -> excluded
        ],
      },
      2: {
        holeNumber: 2,
        approachShots: 3,
        putts: 1,
        approachShotsDetails: [
          makeShot('Dr', 240, true),
          makeShot('7i', 146, true),
        ],
      },
    };

    expect(clubDistanceStatsByRound(scores)).toEqual([
      { club: 'Dr', shotsCount: 1, maxDistance: 240, avgDistance: 240 },
      { club: '7i', shotsCount: 3, maxDistance: 150, avgDistance: 145 },
    ]);
  });
});

describe('validShotsSummary', () => {
  it('returns zeros for empty scores', () => {
    expect(validShotsSummary({})).toEqual({ validShots: 0, totalNonPuttShots: 0 });
  });

  it('counts valid stat shots against total approachShots (excluding putts)', () => {
    const scores: Record<number, HoleScore> = {
      1: {
        holeNumber: 1,
        approachShots: 4,
        putts: 2,
        approachShotsDetails: [
          makeShot('Dr', 230, true),
          makeShot('7i', 145, true),
          makeShot('Pw', 80, false),
          makeShot('LostBall'),
          makeShot('Pt'),
          makeShot('Pt'),
        ],
      },
      2: {
        holeNumber: 2,
        approachShots: 2,
        putts: 3,
        approachShotsDetails: [
          makeShot('5i', 175, true),
          { ...makeShot('Pw', 95, true), location: { latitude: -34.5, longitude: -58.5, accuracy: 50 } }, // bad accuracy
        ],
      },
    };

    expect(validShotsSummary(scores)).toEqual({
      validShots: 3,
      totalNonPuttShots: 6,
    });
  });
});

describe('suggestClubForDistance', () => {
  const makeStat = (
    club: string,
    averageDistance: number | null,
    shotCount = 3
  ): HistoricalClubDistance => ({
    club,
    distance: (averageDistance ?? 100) + 15,
    date: new Date('2026-05-01'),
    holeNumber: 1,
    averageDistance,
    shotCount,
  });

  const sampleStats: HistoricalClubDistance[] = [
    makeStat('3w', 205),
    makeStat('5i', 175),
    makeStat('7i', 150),
    makeStat('8i', 135),
    makeStat('Pw', 110),
    makeStat('Sd', 85),
    makeStat('60', 65),
  ];

  const defaultBag = ['1w', '3w', '5i', '7i', '8i', 'Pw', 'Sd', '60'];

  it('returns null when distance is null, undefined, or below 60 yards', () => {
    expect(suggestClubForDistance(null, sampleStats, defaultBag)).toBeNull();
    expect(suggestClubForDistance(undefined, sampleStats, defaultBag)).toBeNull();
    expect(suggestClubForDistance(0, sampleStats, defaultBag)).toBeNull();
    expect(suggestClubForDistance(MIN_SUGGESTION_DISTANCE - 1, sampleStats, defaultBag)).toBeNull();
  });

  it('returns a suggestion at exactly 60 yards', () => {
    expect(suggestClubForDistance(MIN_SUGGESTION_DISTANCE, sampleStats, defaultBag)).toEqual({
      club: '60',
      averageDistance: 65,
      shotCount: 3,
    });
  });

  it('picks the club whose 5-round average distance is closest to the hole', () => {
    expect(suggestClubForDistance(148, sampleStats, defaultBag)?.club).toBe('7i');
    expect(suggestClubForDistance(139, sampleStats, defaultBag)?.club).toBe('8i');
    expect(suggestClubForDistance(112, sampleStats, defaultBag)?.club).toBe('Pw');
    expect(suggestClubForDistance(215, sampleStats, defaultBag)?.club).toBe('3w');
  });

  it('prefers the longer club on an exact distance tie', () => {
    // 142.5 is equidistant from 8i (135) and 7i (150); test with integer tie: 140 between 130 and 150
    const stats = [makeStat('7i', 150), makeStat('8i', 130)];
    expect(suggestClubForDistance(140, stats, ['7i', '8i'])?.club).toBe('7i');
  });

  it('excludes clubs with null averageDistance (outside the last 5 rounds)', () => {
    const stats = [
      makeStat('7i', null, 0),
      makeStat('8i', 135, 2),
    ];
    expect(suggestClubForDistance(150, stats, ['7i', '8i'])?.club).toBe('8i');
  });

  it('excludes clubs not in the player bag', () => {
    expect(suggestClubForDistance(150, sampleStats, ['5i', '8i', 'Pw'])?.club).toBe('8i');
  });

  it('excludes Driver (1w, Dr, Driver) and Putter from off-the-tee suggestions', () => {
    const stats = [
      makeStat('1w', 240),
      makeStat('Dr', 245),
      makeStat('Driver', 250),
      makeStat('3w', 205),
      makeStat('Pt', 65),
      makeStat('Putter', 65),
    ];
    expect(suggestClubForDistance(245, stats, ['1w', 'Dr', 'Driver', '3w'])?.club).toBe('3w');
    expect(suggestClubForDistance(245, [makeStat('1w', 240)], ['1w'])).toBeNull();
    expect(suggestClubForDistance(65, [makeStat('Pt', 65), makeStat('Putter', 65)], ['Pt', 'Putter'])).toBeNull();
  });

  it('returns null when no eligible clubs have average distances', () => {
    expect(suggestClubForDistance(150, [], defaultBag)).toBeNull();
    expect(suggestClubForDistance(150, [makeStat('7i', null, 0)], defaultBag)).toBeNull();
  });

  it('uses averages from the last 5 finished rounds across different courses', () => {
    const makeCourseRound = (id: string, date: Date, courseId: string, club: string, dist: number): Round => {
      const scores = atParScores();
      scores[1] = {
        ...scores[1],
        approachShotsDetails: [makeShot(club, dist, true)],
      };
      return { ...makeRound(id, date, scores, true), courseId };
    };

    const rounds: Round[] = [
      // 6th oldest round (excluded from 5-round average window) with 7i = 200y
      makeCourseRound('r1', new Date('2026-01-01'), '1', '7i', 200),
      // Last 5 rounds across different courses (courseId '1', '2', '3'): 7i avg = (140+150+160)/3 = 150y, Pw avg = (100+110)/2 = 105y
      makeCourseRound('r2', new Date('2026-02-01'), '2', '7i', 140),
      makeCourseRound('r3', new Date('2026-03-01'), '3', '7i', 150),
      makeCourseRound('r4', new Date('2026-04-01'), '1', '7i', 160),
      makeCourseRound('r5', new Date('2026-05-01'), '2', 'Pw', 100),
      makeCourseRound('r6', new Date('2026-06-01'), '3', 'Pw', 110),
    ];

    const stats = historicalMaxDistanceByClub(rounds);
    const suggestion = suggestClubForDistance(148, stats, ['7i', 'Pw']);
    expect(suggestion).toEqual({
      club: '7i',
      averageDistance: 150,
      shotCount: 3,
    });
  });
});

describe('fairwayHitProgression', () => {
  // Cabeza de Caballo (COURSE_DATA) has 14 holes with par >= 4 (all except holes 3, 6, 12, 16).
  const roundWithFairways = (
    id: string,
    date: Date,
    hits: number,
    isFinished = true
  ): Round => {
    const scores = atParScores();
    const par4PlusHoles = COURSE_DATA.filter(h => h.par >= 4);
    par4PlusHoles.forEach((hole, idx) => {
      scores[hole.number] = {
        ...scores[hole.number],
        approachShotsDetails: [
          { club: '1w', timestamp: date.getTime(), fairwayHit: idx < hits },
        ],
      };
    });
    return makeRound(id, date, scores, isFinished);
  };

  it('returns empty groups when there are no rounds', () => {
    expect(fairwayHitProgression([], COURSE_DATA)).toEqual({
      groups: [],
      totalRoundsConsidered: 0,
    });
  });

  it('excludes legacy rounds without fairwayHit tracking, unfinished rounds, and partial rounds', () => {
    const legacy = makeRound('legacy', new Date('2026-01-01'), atParScores(), true);
    const unfinished = roundWithFairways('unfinished', new Date('2026-01-02'), 14, false);

    const partialScores: Record<number, HoleScore> = {};
    COURSE_DATA.slice(0, 9).forEach(hole => {
      partialScores[hole.number] = {
        holeNumber: hole.number,
        approachShots: hole.par - 1,
        putts: 1,
        approachShotsDetails: hole.par >= 4
          ? [{ club: '1w', timestamp: Date.now(), fairwayHit: true }]
          : undefined,
      };
    });
    const partial = makeRound('partial', new Date('2026-01-03'), partialScores, true);
    const valid = roundWithFairways('valid', new Date('2026-01-04'), 7, true);

    const result = fairwayHitProgression([legacy, unfinished, partial, valid], COURSE_DATA);
    expect(result.totalRoundsConsidered).toBe(1);
    expect(result.groups).toEqual([
      {
        groupNumber: 1,
        roundsCount: 1,
        hits: 7,
        opportunities: 14,
        percentage: 50,
        startDate: new Date('2026-01-04'),
        endDate: new Date('2026-01-04'),
      },
    ]);
  });

  it('ignores par 3 holes and counts LostBall tee shots on par 4+ as misses when round has fairway tracking', () => {
    const scores = atParScores();
    // Hole 1 (par 4): fairway hit
    scores[1] = { ...scores[1], approachShotsDetails: [{ club: '1w', timestamp: 1, fairwayHit: true }] };
    // Hole 2 (par 4): LostBall off the tee (fairwayHit undefined) -> counts as missed fairway
    scores[2] = { ...scores[2], approachShotsDetails: [{ club: 'LostBall', timestamp: 2 }] };
    // Hole 3 (par 3): even if fairwayHit were set, par 3 is excluded
    scores[3] = { ...scores[3], approachShotsDetails: [{ club: '7i', timestamp: 3, fairwayHit: true }] };

    const round = makeRound('r1', new Date('2026-02-01'), scores, true);
    const result = fairwayHitProgression([round], COURSE_DATA);
    expect(result.groups[0]).toMatchObject({
      hits: 1,
      opportunities: 2,
      percentage: 50,
    });
  });

  it('chunks newest-first so the latest group always has 5 rounds, and returns groups oldest-to-newest', () => {
    // 7 rounds: oldest 2 (r1, r2) with 0/14 hits (0%), latest 5 (r3..r7) with 7/14 hits (50%).
    const rounds = [
      roundWithFairways('r1', new Date('2026-01-01'), 0),
      roundWithFairways('r2', new Date('2026-01-02'), 0),
      roundWithFairways('r3', new Date('2026-01-03'), 7),
      roundWithFairways('r4', new Date('2026-01-04'), 7),
      roundWithFairways('r5', new Date('2026-01-05'), 7),
      roundWithFairways('r6', new Date('2026-01-06'), 7),
      roundWithFairways('r7', new Date('2026-01-07'), 7),
    ];

    const result = fairwayHitProgression(rounds, COURSE_DATA);
    expect(result.totalRoundsConsidered).toBe(7);
    expect(result.groups).toEqual([
      {
        groupNumber: 1,
        roundsCount: 2,
        hits: 0,
        opportunities: 28,
        percentage: 0,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-01-02'),
      },
      {
        groupNumber: 2,
        roundsCount: 5,
        hits: 35,
        opportunities: 70,
        percentage: 50,
        startDate: new Date('2026-01-03'),
        endDate: new Date('2026-01-07'),
      },
    ]);
  });

  it('groups the last 15 rounds into 3 groups of 5 and excludes older rounds', () => {
    // 18 rounds total:
    // - 3 oldest (day 1..3): 14/14 hits (100%) -> must be excluded!
    // - Group 1 (day 4..8): 4/14 hits per round -> 20/70 = 28.6%
    // - Group 2 (day 9..13): 7/14 hits per round -> 35/70 = 50%
    // - Group 3 (day 14..18): 10/14 hits per round -> 50/70 = 71.4%
    const rounds: Round[] = [
      ...Array.from({ length: 3 }, (_, i) =>
        roundWithFairways(`old-${i}`, new Date(2026, 0, i + 1), 14)
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        roundWithFairways(`g1-${i}`, new Date(2026, 0, i + 4), 4)
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        roundWithFairways(`g2-${i}`, new Date(2026, 0, i + 9), 7)
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        roundWithFairways(`g3-${i}`, new Date(2026, 0, i + 14), 10)
      ),
    ];

    // Shuffle input order to verify sorting by date
    const shuffled = [...rounds].reverse();
    const result = fairwayHitProgression(shuffled, COURSE_DATA);

    expect(result.totalRoundsConsidered).toBe(15);
    expect(result.groups).toEqual([
      {
        groupNumber: 1,
        roundsCount: 5,
        hits: 20,
        opportunities: 70,
        percentage: 28.6,
        startDate: new Date(2026, 0, 4),
        endDate: new Date(2026, 0, 8),
      },
      {
        groupNumber: 2,
        roundsCount: 5,
        hits: 35,
        opportunities: 70,
        percentage: 50,
        startDate: new Date(2026, 0, 9),
        endDate: new Date(2026, 0, 13),
      },
      {
        groupNumber: 3,
        roundsCount: 5,
        hits: 50,
        opportunities: 70,
        percentage: 71.4,
        startDate: new Date(2026, 0, 14),
        endDate: new Date(2026, 0, 18),
      },
    ]);
  });
});

describe('calculateHandicapHistory', () => {
  it('returns empty array when fewer than 3 eligible 18-hole rounds exist', () => {
    const rounds = [
      overParRound('r1', new Date('2026-01-01'), 12),
      overParRound('r2', new Date('2026-01-05'), 10),
    ];
    expect(calculateHandicapHistory(rounds, COURSE_DATA)).toEqual([]);
  });

  it('computes chronological handicap progression starting at round 3 and matches current handicap at the end', () => {
    const rounds = [
      overParRound('r1', new Date('2026-01-01'), 14),
      overParRound('r2', new Date('2026-01-05'), 12),
      overParRound('r3', new Date('2026-01-10'), 10), // best 1 (10) - 2 = 8
      overParRound('r4', new Date('2026-01-15'), 8),  // best 1 (8) - 1 = 7
      overParRound('r5', new Date('2026-01-20'), 6),  // best 1 (6) - 0 = 6
    ];

    // Shuffled order to verify chronological sorting
    const history = calculateHandicapHistory([rounds[3], rounds[0], rounds[4], rounds[1], rounds[2]], COURSE_DATA);

    expect(history.map(p => ({
      roundId: p.roundId,
      roundNumber: p.roundNumber,
      handicap: p.handicap,
      differential: p.differential,
    }))).toEqual([
      { roundId: 'r3', roundNumber: 3, handicap: 8, differential: 10 },
      { roundId: 'r4', roundNumber: 4, handicap: 7, differential: 8 },
      { roundId: 'r5', roundNumber: 5, handicap: 6, differential: 6 },
    ]);

    expect(history[history.length - 1].handicap).toBe(
      calculateEstimatedHandicap(rounds, COURSE_DATA)
    );
  });

  it('excludes Goodyear Golf Club (courseId "4") and incomplete rounds from the timeline and calculation', () => {
    const partialScores: Record<number, HoleScore> = {};
    COURSE_DATA.slice(0, 9).forEach(hole => {
      partialScores[hole.number] = { holeNumber: hole.number, approachShots: hole.par - 1, putts: 1 };
    });
    const partial = makeRound('partial', new Date('2026-01-03'), partialScores, true);
    const goodyear = { ...overParRound('gy', new Date('2026-01-08'), 2), courseId: '4' };

    const validRounds = [
      overParRound('r1', new Date('2026-01-01'), 14),
      overParRound('r2', new Date('2026-01-05'), 12),
      overParRound('r3', new Date('2026-01-10'), 10),
    ];

    const history = calculateHandicapHistory([...validRounds, partial, goodyear], COURSE_DATA);

    expect(history).toHaveLength(1);
    expect(history[0].roundId).toBe('r3');
    expect(history[0].roundNumber).toBe(3);
    expect(history[0].handicap).toBe(8);
  });

  it('applies the 20-round WHS sliding window as new rounds are added', () => {
    // Rounds 1..20 with differentials 1..20 -> at round 20, best 8 are 1..8 (avg 4.5)
    // Round 21 with differential 0 -> window is rounds 2..21 (differentials 2..20 and 0) -> best 8 are 0,2..8 (avg 35/8 = 4.4)
    const rounds = Array.from({ length: 21 }, (_, i) =>
      overParRound(`r${i + 1}`, new Date(2026, 0, i + 1), i === 20 ? 0 : i + 1)
    );

    const history = calculateHandicapHistory(rounds, COURSE_DATA);
    expect(history).toHaveLength(19); // rounds 3..21
    expect(history[history.length - 2].handicap).toBe(4.5);
    expect(history[history.length - 1].handicap).toBe(4.4);
  });
});
