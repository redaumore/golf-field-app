import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Profile } from '../Profile';
import type { FairwayHitProgression, HandicapHistoryPoint } from '../../utils/stats';

const renderProfile = (
  fairwayProgression: FairwayHitProgression,
  handicapHistory: HandicapHistoryPoint[] = []
) =>
  render(
    <Profile
      playerName="Rolando"
      breakdown={{
        handicap: 12.4,
        rounds: [],
        usedCount: 0,
        averageDifferential: null,
        adjustment: 0,
      }}
      handicapHistory={handicapHistory}
      roundsCount={15}
      lostBallsAverage={{ average: 1.4, roundsConsidered: 5, totalLostBalls: 7 }}
      fairwayProgression={fairwayProgression}
      historicalClubDistances={[]}
      bag={['1w', '7i', 'Pw']}
      onAddClub={vi.fn()}
      onRemoveClub={vi.fn()}
      onMoveClub={vi.fn()}
      onNameChange={vi.fn()}
      onMenuClick={vi.fn()}
      onBack={vi.fn()}
    />
  );

describe('Profile Fairways Hit progression', () => {
  it('renders an empty state when no rounds have fairway tracking', () => {
    renderProfile({ groups: [], totalRoundsConsidered: 0 });

    expect(screen.getByText('Fairways Hit')).toBeInTheDocument();
    expect(
      screen.getByText(/Necesitás rondas finalizadas con Fairway Hit registrado/i)
    ).toBeInTheDocument();
  });

  it('renders the 3 groups of 5 rounds with percentages, counts, delta, and progress bars', () => {
    renderProfile({
      totalRoundsConsidered: 15,
      groups: [
        {
          groupNumber: 1,
          roundsCount: 5,
          hits: 28,
          opportunities: 70,
          percentage: 40,
          startDate: new Date(2026, 2, 1),
          endDate: new Date(2026, 2, 15),
        },
        {
          groupNumber: 2,
          roundsCount: 5,
          hits: 32,
          opportunities: 70,
          percentage: 45.7,
          startDate: new Date(2026, 2, 20),
          endDate: new Date(2026, 3, 5),
        },
        {
          groupNumber: 3,
          roundsCount: 5,
          hits: 38,
          opportunities: 70,
          percentage: 54.3,
          startDate: new Date(2026, 3, 10),
          endDate: new Date(2026, 3, 25),
        },
      ],
    });

    expect(screen.getByText('+8.6% vs. bloque anterior')).toBeInTheDocument();
    expect(screen.getByText('38 de 70 fairways en tus últimas 5 rondas')).toBeInTheDocument();
    expect(screen.getByText('Previas 5 rondas')).toBeInTheDocument();
    expect(screen.getByText('Anteriores 5 rondas')).toBeInTheDocument();
    expect(screen.getByText('Últimas 5 rondas')).toBeInTheDocument();
    expect(screen.getByText('28/70')).toBeInTheDocument();
    expect(screen.getByText('32/70')).toBeInTheDocument();
    expect(screen.getByText('38/70')).toBeInTheDocument();
    expect(screen.getByText('40.0%')).toBeInTheDocument();
    expect(screen.getByText('45.7%')).toBeInTheDocument();
    expect(screen.getAllByText('54.3%')).toHaveLength(2); // hero + latest group row

    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(3);
    expect(bars[0]).toHaveAttribute('value', '40');
    expect(bars[1]).toHaveAttribute('value', '45.7');
    expect(bars[2]).toHaveAttribute('value', '54.3');
  });

  it('shows negative delta when the latest group drops compared to the previous group', () => {
    renderProfile({
      totalRoundsConsidered: 10,
      groups: [
        {
          groupNumber: 1,
          roundsCount: 5,
          hits: 35,
          opportunities: 70,
          percentage: 50,
          startDate: new Date(2026, 2, 1),
          endDate: new Date(2026, 2, 15),
        },
        {
          groupNumber: 2,
          roundsCount: 5,
          hits: 28,
          opportunities: 70,
          percentage: 40,
          startDate: new Date(2026, 2, 20),
          endDate: new Date(2026, 3, 5),
        },
      ],
    });

    expect(screen.getByText('-10.0% vs. bloque anterior')).toBeInTheDocument();
  });
});

describe('Profile Handicap evolution chart', () => {
  it('hides the chart when handicap history is empty', () => {
    renderProfile({ groups: [], totalRoundsConsidered: 0 }, []);

    expect(screen.queryByText('Evolución por ronda')).not.toBeInTheDocument();
  });

  it('renders the evolution chart and lets the user step across rounds', async () => {
    const user = userEvent.setup();
    const history: HandicapHistoryPoint[] = [
      {
        roundId: 'r3',
        date: new Date(2026, 2, 1),
        roundNumber: 3,
        handicap: 15.0,
        grossScore: 90,
        adjustedGrossScore: 88,
        differential: 15.0,
      },
      {
        roundId: 'r4',
        date: new Date(2026, 2, 15),
        roundNumber: 4,
        handicap: 13.5,
        grossScore: 87,
        adjustedGrossScore: 87,
        differential: 13.5,
      },
      {
        roundId: 'r5',
        date: new Date(2026, 3, 1),
        roundNumber: 5,
        handicap: 12.4,
        grossScore: 85,
        adjustedGrossScore: 85,
        differential: 12.4,
      },
    ];

    renderProfile({ groups: [], totalRoundsConsidered: 0 }, history);

    expect(screen.getByText('Evolución por ronda')).toBeInTheDocument();
    expect(screen.getByText('-2.6 desde R3')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Evolución del hándicap desde ronda 3/i })).toBeInTheDocument();
    expect(screen.getByText(/Bruto 85/)).toBeInTheDocument();
    expect(screen.getByText(/Mín 12\.4 · Máx 15\.0 · 3 rondas calculadas/)).toBeInTheDocument();

    const prevBtn = screen.getByRole('button', { name: 'Ronda anterior' });
    const nextBtn = screen.getByRole('button', { name: 'Ronda siguiente' });
    expect(nextBtn).toBeDisabled();

    await user.click(prevBtn);
    expect(screen.getByText(/Bruto 87/)).toBeInTheDocument();
    expect(nextBtn).toBeEnabled();
  });
});
