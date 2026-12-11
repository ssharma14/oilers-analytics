import { getOilersRoster, getPlayerStats, getTeamStats, getOilersSchedule, getGamePlayByPlay, type GameInfo } from '../services/nhlApi';
import { getGameScorers } from '../services/gameData';

export type GameResult = 'W' | 'L' | 'OTL';

export type RagDoc = {
  id: string;
  text: string;
  metadata: {
    type: 'game' | 'player' | 'team';
    date?: string;          // game date, YYYY-MM-DD
    opponent?: string;      // opponent abbrev, e.g. CGY
    opponentName?: string;  // e.g. Calgary Flames
    home?: boolean;
    result?: GameResult;    // from the Oilers' side; OTL = lost in OT or shootout
    player?: string;        // full name, e.g. Connor McDavid
    playerId?: number;
    position?: string;
  };
};

const OILERS_ABBREV = 'EDM';
const REGULAR_SEASON = 2;
const PLAYOFFS = 3;

// "2026-11-12" -> "Nov 12, 2026" (parsed as UTC so the day doesn't shift)
function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

function isFinished(game: GameInfo): boolean {
  return game.gameState === 'OFF' || game.gameState === 'FINAL';
}

async function buildGameDoc(game: any): Promise<RagDoc> {
  const home = game.homeTeam.abbrev === OILERS_ABBREV;
  const oilers = home ? game.homeTeam : game.awayTeam;
  const opponent = home ? game.awayTeam : game.homeTeam;
  const opponentName = [opponent.placeName?.default, opponent.commonName?.default].filter(Boolean).join(' ')
    || opponent.abbrev;

  const won = oilers.score > opponent.score;
  const lastPeriod = game.gameOutcome?.lastPeriodType;
  const gameResult: GameResult = won ? 'W' : lastPeriod === 'OT' || lastPeriod === 'SO' ? 'OTL' : 'L';
  const suffix = lastPeriod === 'OT' ? ' in overtime' : lastPeriod === 'SO' ? ' in a shootout' : '';
  const result = won
    ? `Oilers beat ${opponentName} ${oilers.score}–${opponent.score}`
    : `Oilers lost to ${opponentName} ${oilers.score}–${opponent.score}`;

  const [scorers, pbp] = await Promise.all([getGameScorers(game.id), getGamePlayByPlay(game.id)]);

  let shotsFor = 0;
  let shotsAgainst = 0;
  for (const play of pbp.plays) {
    if (play.typeDescKey !== 'shot-on-goal' && play.typeDescKey !== 'goal') continue;
    if (play.periodDescriptor.periodType === 'SO') continue;
    play.details?.eventOwnerTeamId === oilers.id ? shotsFor++ : shotsAgainst++;
  }

  const goals = scorers.length
    ? scorers.map((s) => `${s.name} ${s.goals}`).join(', ')
    : 'none';

  return {
    id: `game-${game.id}`,
    text: `${formatDate(game.gameDate)}: ${result}${suffix} ${home ? 'at home' : 'on the road'}. `
      + `Goals: ${goals}. Shots ${shotsFor}–${shotsAgainst}.`,
    metadata: {
      type: 'game',
      date: game.gameDate,
      opponent: opponent.abbrev,
      opponentName,
      home,
      result: gameResult,
    },
  };
}

function buildPlayerDoc(player: any, landing: any, season: string): RagDoc | null {
  const name = `${player.firstName.default} ${player.lastName.default}`;
  const pos = player.positionCode;

  // featuredStats is missing or from an older season if he hasn't played this year
  if (landing.featuredStats?.season !== Number(season)) return null;
  const s = landing.featuredStats.regularSeason?.subSeason;
  if (!s) return null;

  const text = pos === 'G'
    ? `${name}, G: ${s.gamesPlayed} GP, ${s.wins}-${s.losses}-${s.otLosses}, `
      + `${s.goalsAgainstAvg.toFixed(2)} GAA, ${s.savePctg.toFixed(3)} SV%, ${s.shutouts} SO.`
    : `${name}, ${pos}: ${s.gamesPlayed} GP, ${s.goals} G, ${s.assists} A, ${s.points} PTS, ${signed(s.plusMinus)}.`;

  return {
    id: `player-${player.id}`,
    text,
    metadata: { type: 'player', player: name, playerId: player.id, position: pos },
  };
}

function buildTeamDoc(team: any, skaters: { name: string; goals: number; points: number }[]): RagDoc {
  const top = (key: 'goals' | 'points') =>
    [...skaters].sort((a, b) => b[key] - a[key]).slice(0, 3).map((p) => `${p.name} ${p[key]}`).join(', ');

  return {
    id: 'team-summary',
    text: `Edmonton Oilers ${team.seasonId} season: ${team.wins}-${team.losses}-${team.otLosses} record, `
      + `${team.points} points in ${team.gamesPlayed} games, ${ordinal(team.divisionSequence)} in the ${team.divisionName} Division. `
      + `Goals for ${team.goalFor}, goals against ${team.goalAgainst} (${signed(team.goalDifferential)}). `
      + `Points leaders: ${top('points')}. Goal leaders: ${top('goals')}.`,
    metadata: { type: 'team' },
  };
}

export async function buildDocs(season: string): Promise<RagDoc[]> {
  const docs: RagDoc[] = [];

  const roster = await getOilersRoster();
  const skaters: { name: string; goals: number; points: number }[] = [];
  for (const player of roster) {
    const landing = await getPlayerStats(player.id);
    const doc = buildPlayerDoc(player, landing, season);
    if (!doc) continue;
    docs.push(doc);

    const s = landing.featuredStats.regularSeason.subSeason;
    if (player.positionCode !== 'G') {
      skaters.push({ name: `${player.firstName.default} ${player.lastName.default}`, goals: s.goals, points: s.points });
    }
  }

  docs.unshift(buildTeamDoc(await getTeamStats(), skaters));

  const games = (await getOilersSchedule(season)).filter(
    (g: any) => isFinished(g) && (g.gameType === REGULAR_SEASON || g.gameType === PLAYOFFS),
  );
  for (const game of games) {
    docs.push(await buildGameDoc(game));
  }

  return docs;
}
