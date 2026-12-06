import { extractShots, getGamePlayByPlay, getOilersSchedule, type GameInfo } from './nhlApi';

const OILERS_ABBREV = 'EDM';

export async function getRecentGames(season: string, limit = 20): Promise<GameInfo[]> {
  const games = await getOilersSchedule(season);
  return games
    .filter((game) => game.gameState === 'OFF' || game.gameState === 'FINAL')
    .sort((a, b) => new Date(b.gameDate).getTime() - new Date(a.gameDate).getTime())
    .slice(0, limit);
}

export async function getGameShots(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);
  const shots = extractShots(pbp);

  const rosterMap = new Map(
    pbp.rosterSpots.map(player => [
      player.playerId,
      `${player.firstName.default} ${player.lastName.default}`
    ])
  );

  const shotsWithNames = shots.map(shot => ({
    ...shot,
    shooterName: rosterMap.get(shot.shooterId || 0) || 'Unknown'
  }));

  return shotsWithNames;
}

// for/against/percent/differential are from EDM's side, home or away
export async function getGameCorsi(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);

  const corsiEvents = ['shot-on-goal', 'missed-shot', 'blocked-shot', 'goal'];
  const homeTeamId = pbp.homeTeam.id;
  const oilersAway = pbp.awayTeam.abbrev === OILERS_ABBREV;

  let homeCorsi = 0;
  let awayCorsi = 0;
  const forAgainst = () => oilersAway ? [awayCorsi, homeCorsi] : [homeCorsi, awayCorsi];

  const flow = pbp.plays
    .filter(play =>
      corsiEvents.includes(play.typeDescKey) &&
      play.periodDescriptor.periodType !== 'SO' &&
      play.details?.eventOwnerTeamId !== undefined)
    .map(play => {
      play.details!.eventOwnerTeamId === homeTeamId ? homeCorsi++ : awayCorsi++;
      const [corsiFor, corsiAgainst] = forAgainst();
      return {
        period: play.periodDescriptor.number,
        time: play.timeInPeriod,
        timeRemaining: play.timeRemaining,
        type: play.typeDescKey,
        situationCode: play.situationCode,
        homeCorsi,
        awayCorsi,
        differential: corsiFor - corsiAgainst,
      };
    });

  const [corsiFor, corsiAgainst] = forAgainst();
  const total = corsiFor + corsiAgainst;
  return {
    homeCorsi,
    awayCorsi,
    corsiFor,
    corsiAgainst,
    corsiPercent: total ? (corsiFor / total) * 100 : 50,
    flow,
  };
}

export async function getGameScorers(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);

  const rosterMap = new Map(
    pbp.rosterSpots.map(player => [
      player.playerId,
      {
        name: `${player.firstName.default} ${player.lastName.default}`,
        teamId: player.teamId
      }
    ])
  );

  const goals = pbp.plays
    .filter(play => play.typeDescKey === 'goal')
    .map(play => {
      const scorerId = play.details?.scoringPlayerId;
      const playerInfo = rosterMap.get(scorerId || 0);
      return {
        scorerId,
        name: playerInfo?.name || 'Unknown',
        teamId: playerInfo?.teamId,
        period: play.periodDescriptor.number,
        time: play.timeInPeriod
      };
    });

  const OILERS_TEAM_ID = 22;

  const oilersGoals = goals.filter(goal => goal.teamId === OILERS_TEAM_ID);

  const scorerCounts = oilersGoals.reduce((acc, goal) => {
    const key = goal.name;
    if (!acc[key]) {
      acc[key] = { name: goal.name, goals: 0, teamId: goal.teamId };
    }
    acc[key].goals++;
    return acc;
  }, {} as Record<string, { name: string; goals: number; teamId?: number }>);

  return Object.values(scorerCounts)
    .sort((a, b) => b.goals - a.goals);
}