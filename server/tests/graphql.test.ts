import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApolloServer } from '@apollo/server';
import { AxiosError } from 'axios';
import { typeDefs } from '../src/graphql/schema';
import { resolvers } from '../src/graphql/resolvers';

// ---------------------------------------------------------------------------
// Mock axios, not nhlApi: getCachedOrFetch and the calculations run for real.
// vi.mock is hoisted above the imports, so the mock fn must come from vi.hoisted.
// ---------------------------------------------------------------------------
const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual, // keeps the real AxiosError class
    default: { get: mockGet, isAxiosError: actual.default.isAxiosError },
  };
});

// ---------------------------------------------------------------------------
// Based on the latest EDM vs WSH game: Dec 3, 2026, WSH 2 @ EDM 4
// (id 2026020456). The six goals are the real ones; the play-by-play is cut
// down to a few events so the expected numbers can be counted by hand.
// ---------------------------------------------------------------------------
const EDM = 22;
const WSH = 15;
const GAME_ID = 2026020456;
const CACHE_GAME_ID = 2026020441; // a separate id, so the cache test starts cold
const AWAY_GAME_ID = 2026020622; // the same plays with EDM as the away team (Dec 28 @ WSH)

const MCDAVID = 8478402;
const DRAISAITL = 8477934;
const PODKOLZIN = 8481617;
const TUCH = 8477949;
const HUTSON = 8484873;

function play(
  eventId: number,
  period: number,
  time: string,
  typeDescKey: string,
  details: Record<string, number | string> = {},
  { periodType = 'REG', situationCode = '1551' } = {},
) {
  return {
    eventId,
    periodDescriptor: { number: period, periodType },
    timeInPeriod: time,
    timeRemaining: '00:00',
    situationCode,
    typeDescKey,
    typeCode: 0,
    details,
  };
}

function player(teamId: number, playerId: number, first: string, last: string, sweaterNumber: number, positionCode: string) {
  return { teamId, playerId, firstName: { default: first }, lastName: { default: last }, sweaterNumber, positionCode, headshot: '' };
}

function makePbp(id: number) {
  const edm = { id: EDM, abbrev: 'EDM', score: 4 };
  const wsh = { id: WSH, abbrev: 'WSH', score: 2 };
  const edmAway = id === AWAY_GAME_ID;
  return {
    id,
    gameDate: '2026-12-03',
    gameState: 'OFF',
    homeTeam: edmAway ? wsh : edm,
    awayTeam: edmAway ? edm : wsh,
    rosterSpots: [
      player(EDM, MCDAVID, 'Connor', 'McDavid', 97, 'C'),
      player(EDM, DRAISAITL, 'Leon', 'Draisaitl', 29, 'C'),
      player(EDM, PODKOLZIN, 'Vasily', 'Podkolzin', 92, 'R'),
      player(WSH, TUCH, 'Alex', 'Tuch', 89, 'R'),
      player(WSH, HUTSON, 'Cole', 'Hutson', 44, 'D'),
    ],
    plays: [
      play(1, 1, '00:00', 'faceoff', { eventOwnerTeamId: EDM }), // not a shot: ignored everywhere
      play(2, 1, '03:12', 'shot-on-goal', { eventOwnerTeamId: WSH, shootingPlayerId: TUCH, xCoord: 70, yCoord: 8 }),
      play(3, 1, '07:45', 'missed-shot', { eventOwnerTeamId: EDM, shootingPlayerId: MCDAVID, xCoord: -75, yCoord: -10 }),
      play(4, 1, '12:20', 'blocked-shot', { eventOwnerTeamId: EDM, shootingPlayerId: DRAISAITL }), // no coords: Corsi yes, shot map no
      // The six real goals.
      play(5, 2, '01:30', 'goal', { eventOwnerTeamId: EDM, scoringPlayerId: PODKOLZIN, xCoord: -80, yCoord: 2 }),
      play(6, 2, '16:09', 'goal', { eventOwnerTeamId: WSH, scoringPlayerId: TUCH, xCoord: 82, yCoord: -18 }, { situationCode: '1541' }),
      play(7, 3, '04:59', 'goal', { eventOwnerTeamId: EDM, scoringPlayerId: DRAISAITL, xCoord: 76, yCoord: -4 }),
      play(8, 3, '08:39', 'goal', { eventOwnerTeamId: EDM, scoringPlayerId: MCDAVID, xCoord: 84, yCoord: -3 }),
      play(9, 3, '15:34', 'goal', { eventOwnerTeamId: WSH, scoringPlayerId: HUTSON, xCoord: -50, yCoord: 16 }),
      play(10, 3, '18:36', 'goal', { eventOwnerTeamId: EDM, scoringPlayerId: PODKOLZIN, xCoord: -64, yCoord: -14 }, { situationCode: '0651' }), // empty net
      // Not in the real game (it ended in regulation): added to check that
      // shootout attempts stay on the shot map but out of Corsi.
      play(11, 5, '00:00', 'shot-on-goal', { eventOwnerTeamId: EDM, shootingPlayerId: MCDAVID, xCoord: 70, yCoord: 0 }, { periodType: 'SO' }),
    ],
  };
}

// The real schedule around that game.
const schedule = {
  games: [
    { id: 2026020427, gameDate: '2026-11-28', gameState: 'OFF', homeTeam: { abbrev: 'SEA' }, awayTeam: { abbrev: 'EDM' } },
    { id: 2026020456, gameDate: '2026-12-03', gameState: 'OFF', homeTeam: { abbrev: 'EDM' }, awayTeam: { abbrev: 'WSH' } },
    { id: 2026020479, gameDate: '2026-12-06', gameState: 'FUT', homeTeam: { abbrev: 'CHI' }, awayTeam: { abbrev: 'EDM' } },
    { id: 2026020441, gameDate: '2026-12-01', gameState: 'OFF', homeTeam: { abbrev: 'EDM' }, awayTeam: { abbrev: 'BUF' } },
  ],
};

// The NHL calls them goalFor, goalAgainst and pointPctg.
const standings = {
  standings: [
    { teamAbbrev: { default: 'WSH' }, teamName: { default: 'Washington Capitals' }, gamesPlayed: 30, wins: 15, losses: 12, otLosses: 3, points: 33, goalFor: 90, goalAgainst: 95, pointPctg: 0.55 },
    { teamAbbrev: { default: 'EDM' }, teamName: { default: 'Edmonton Oilers' }, gamesPlayed: 31, wins: 20, losses: 7, otLosses: 4, points: 44, goalFor: 116, goalAgainst: 92, pointPctg: 0.709677 },
  ],
};

function notFound() {
  return new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404, statusText: 'Not Found', data: {}, headers: {}, config: {} as never,
  });
}

// Fake NHL API: answer by URL, 404 for anything else.
mockGet.mockImplementation(async (url: string) => {
  const pbp = url.match(/\/gamecenter\/(\d+)\/play-by-play$/);
  if (pbp && [GAME_ID, CACHE_GAME_ID, AWAY_GAME_ID].includes(Number(pbp[1]))) {
    return { data: makePbp(Number(pbp[1])) };
  }
  if (url.includes('/club-schedule-season/EDM/')) return { data: schedule };
  if (url.endsWith('/v1/standings/now')) return { data: standings };
  throw notFound();
});

// ---------------------------------------------------------------------------
const server = new ApolloServer({ typeDefs, resolvers });

async function run(query: string, variables?: Record<string, unknown>) {
  const res = await server.executeOperation({ query, variables });
  if (res.body.kind !== 'single') throw new Error('expected a single result');
  return res.body.singleResult;
}

const GAME_QUERY = `
  query Game($id: Int!) {
    game(id: $id) {
      id
      shots { eventId type shooterName }
      corsi { homeCorsi awayCorsi corsiFor corsiAgainst corsiPercent flow { differential } }
      scorers { name goals }
    }
  }`;

// Braces matter: `() => mockGet.mockClear()` would return the mock, and
// Vitest would call it as a cleanup function after each test.
beforeEach(() => {
  mockGet.mockClear();
});

describe('game(id)', () => {
  it('returns shots, Corsi and scorers', async () => {
    const { data, errors } = await run(GAME_QUERY, { id: GAME_ID });
    expect(errors).toBeUndefined();
    const game = data?.game as any;

    // Shots: every shot type with coordinates, shootout included; no faceoff,
    // no blocked shot without coordinates.
    expect(game.shots.map((s: any) => s.eventId)).toEqual([2, 3, 5, 6, 7, 8, 9, 10, 11]);
    expect(game.shots.find((s: any) => s.eventId === 5).shooterName).toBe('Vasily Podkolzin');

    // Corsi: EDM 3,4,5,7,8,10 / WSH 2,6,9; shootout and faceoff left out.
    expect(game.corsi.homeCorsi).toBe(6);
    expect(game.corsi.awayCorsi).toBe(3);
    expect(game.corsi.corsiFor).toBe(6);
    expect(game.corsi.corsiAgainst).toBe(3);
    expect(game.corsi.corsiPercent).toBeCloseTo(66.67, 1);
    expect(game.corsi.flow).toHaveLength(9);
    expect(game.corsi.flow.at(-1).differential).toBe(3);

    // Scorers: Oilers goals only, most goals first (ties keep goal order).
    expect(game.scorers).toEqual([
      { name: 'Vasily Podkolzin', goals: 2 },
      { name: 'Leon Draisaitl', goals: 1 },
      { name: 'Connor McDavid', goals: 1 },
    ]);
  });

  it("counts Corsi from the Oilers' side in an away game", async () => {
    const { data, errors } = await run(GAME_QUERY, { id: AWAY_GAME_ID });
    expect(errors).toBeUndefined();
    const corsi = (data?.game as any).corsi;

    // By venue, the numbers swap...
    expect(corsi.homeCorsi).toBe(3);
    expect(corsi.awayCorsi).toBe(6);
    // ...but from the Oilers' side they're the same as the home game.
    expect(corsi.corsiFor).toBe(6);
    expect(corsi.corsiAgainst).toBe(3);
    expect(corsi.corsiPercent).toBeCloseTo(66.67, 1);
    expect(corsi.flow.at(-1).differential).toBe(3);
  });

  it('fetches the play-by-play once and serves the rest from the cache', async () => {
    await run(GAME_QUERY, { id: CACHE_GAME_ID }); // game + shots + corsi + scorers
    await run(GAME_QUERY, { id: CACHE_GAME_ID }); // all cached
    const pbpCalls = mockGet.mock.calls.filter(([url]) =>
      url.endsWith(`/gamecenter/${CACHE_GAME_ID}/play-by-play`));
    expect(pbpCalls).toHaveLength(1);
  });

  it('returns null for an id the NHL does not know', async () => {
    const { data, errors } = await run(GAME_QUERY, { id: 999 });
    expect(errors).toBeUndefined();
    expect(data?.game).toBeNull();
  });

  it('rejects a bad id with BAD_USER_INPUT', async () => {
    const { errors } = await run(GAME_QUERY, { id: 0 });
    expect(errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
    expect(mockGet).not.toHaveBeenCalled();
  });
});

describe('games(season)', () => {
  it('lists completed games only, newest first', async () => {
    const { data, errors } = await run(`{ games(season: "20262027") { id gameState } }`);
    expect(errors).toBeUndefined();
    expect((data?.games as any[]).map((g) => g.id)).toEqual([2026020456, 2026020441, 2026020427]);
  });

  it('rejects a bad season with BAD_USER_INPUT', async () => {
    const { errors } = await run(`{ games(season: "abc") { id } }`);
    expect(errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
  });
});

describe('teamStats', () => {
  it("returns the Oilers' standings, with the NHL field names mapped", async () => {
    const { data, errors } = await run(`{ teamStats {
      wins losses otLosses points goalsFor goalsAgainst pointPctg teamAbbrev { default }
    } }`);
    expect(errors).toBeUndefined();
    expect(data?.teamStats).toEqual({
      wins: 20, losses: 7, otLosses: 4, points: 44,
      goalsFor: 116, goalsAgainst: 92, pointPctg: 0.709677,
      teamAbbrev: { default: 'EDM' },
    });
  });
});
