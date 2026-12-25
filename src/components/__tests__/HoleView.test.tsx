import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HoleView } from '../HoleView';
import type { Hole, HoleScore } from '../../types';
import type { HistoricalClubDistance } from '../../utils/stats';

// Cabeza de Caballo Hole 1 greenCenter: (-34.858028, -58.562285)
const HOLE: Hole = {
  number: 1,
  par: 4,
  distance: 357,
  greenCenter: { latitude: -34.858028, longitude: -58.562285 },
  teeLocation: { latitude: -34.857909, longitude: -58.565960 },
};

// ~150 yards west of greenCenter
const LOC_150Y = { latitude: -34.858028, longitude: -58.563785, accuracy: 5 };
// ~40 yards west of greenCenter (< 60 yards)
const LOC_40Y = { latitude: -34.858028, longitude: -58.562685, accuracy: 5 };

const CLUB_STATS: HistoricalClubDistance[] = [
  { club: '5i', distance: 185, date: new Date('2026-05-01'), holeNumber: 1, averageDistance: 175, shotCount: 4 },
  { club: '7i', distance: 160, date: new Date('2026-05-01'), holeNumber: 1, averageDistance: 150, shotCount: 5 },
  { club: 'Pw', distance: 120, date: new Date('2026-05-01'), holeNumber: 1, averageDistance: 110, shotCount: 3 },
];

const BAG = ['1w', '5i', '7i', 'Pw', 'Sd'];

const renderHoleView = (score: HoleScore, isReadOnly = false) =>
  render(
    <HoleView
      hole={HOLE}
      score={score}
      onUpdateScore={vi.fn()}
      onNext={vi.fn()}
      onPrev={vi.fn()}
      onFinishRound={vi.fn()}
      isFirst={true}
      isLast={false}
      isReadOnly={isReadOnly}
      relativeScore={0}
      onMenuClick={vi.fn()}
      bagClubs={BAG}
      historicalClubDistances={CLUB_STATS}
    />
  );

describe('HoleView club suggestion', () => {
  it('does not show a club suggestion before the first shot', () => {
    renderHoleView({
      holeNumber: 1,
      approachShots: 0,
      putts: 0,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [],
    });

    expect(screen.queryByText(/Sugerido:/i)).not.toBeInTheDocument();
  });

  it('suggests the closest club after the first shot when >= 60 yards from the hole', () => {
    renderHoleView({
      holeNumber: 1,
      approachShots: 1,
      putts: 0,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [
        { club: '1w', timestamp: Date.now(), location: LOC_150Y, distance: 210, isRepresentative: true },
      ],
    });

    const suggestionBtn = screen.getByRole('button', { name: /Palo sugerido 7i, promedio 150 yardas/i });
    expect(suggestionBtn).toBeInTheDocument();
    expect(suggestionBtn).toHaveTextContent('7i');
    expect(suggestionBtn).toHaveTextContent('prom. 150y');
  });

  it('hides the suggestion when the ball is less than 60 yards from the hole', () => {
    renderHoleView({
      holeNumber: 1,
      approachShots: 2,
      putts: 0,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [
        { club: '1w', timestamp: Date.now(), location: LOC_150Y, distance: 210, isRepresentative: true },
        { club: 'Pw', timestamp: Date.now(), location: LOC_40Y, distance: 110, isRepresentative: true },
      ],
    });

    expect(screen.queryByText(/Sugerido:/i)).not.toBeInTheDocument();
  });

  it('hides the suggestion once putts have been recorded', () => {
    renderHoleView({
      holeNumber: 1,
      approachShots: 1,
      putts: 1,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [
        { club: '1w', timestamp: Date.now(), location: LOC_150Y, distance: 210, isRepresentative: true },
        { club: 'Pt', timestamp: Date.now() },
      ],
    });

    expect(screen.queryByText(/Sugerido:/i)).not.toBeInTheDocument();
  });

  it('selects the suggested club when clicking the suggestion banner', async () => {
    const user = userEvent.setup();
    renderHoleView({
      holeNumber: 1,
      approachShots: 1,
      putts: 0,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [
        { club: '1w', timestamp: Date.now(), location: LOC_150Y, distance: 210, isRepresentative: true },
      ],
    });

    const addBtn = screen.getByRole('button', { name: '+' });
    expect(addBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Palo sugerido 7i/i }));
    expect(addBtn).toBeEnabled();
  });

  it('dismisses the suggestion when clicking the close button and restores it after a new shot', async () => {
    const user = userEvent.setup();
    const initialScore: HoleScore = {
      holeNumber: 1,
      approachShots: 1,
      putts: 0,
      teeLocation: HOLE.teeLocation,
      approachShotsDetails: [
        { club: '1w', timestamp: Date.now(), location: LOC_150Y, distance: 210, isRepresentative: true },
      ],
    };

    const { rerender } = renderHoleView(initialScore);

    expect(screen.getByRole('button', { name: /Palo sugerido 7i/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cerrar sugerencia/i }));
    expect(screen.queryByText(/Sugerido:/i)).not.toBeInTheDocument();

    // Recording a new shot with updated GPS location (>= 60y) shows a fresh suggestion
    const LOC_110Y = { latitude: -34.858028, longitude: -58.563385, accuracy: 5 };
    rerender(
      <HoleView
        hole={HOLE}
        score={{
          ...initialScore,
          approachShots: 2,
          approachShotsDetails: [
            ...initialScore.approachShotsDetails!,
            { club: '7i', timestamp: Date.now(), location: LOC_110Y, distance: 40, isRepresentative: false },
          ],
        }}
        onUpdateScore={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onFinishRound={vi.fn()}
        isFirst={true}
        isLast={false}
        isReadOnly={false}
        relativeScore={0}
        onMenuClick={vi.fn()}
        bagClubs={BAG}
        historicalClubDistances={CLUB_STATS}
      />
    );

    expect(screen.getByRole('button', { name: /Palo sugerido Pw/i })).toBeInTheDocument();
  });
});
