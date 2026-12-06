import { extractShots, getGamePlayByPlay, getOilersSchedule, type GameInfo } from './nhlApi';

// The last 20 completed games, most recent first.
export async function getRecentGames(season: string): Promise<GameInfo[]> {
  const games = await getOilersSchedule(season);
  return games
    .filter((game) => game.gameState === 'OFF' || game.gameState === 'FINAL')
    .sort((a, b) => new Date(b.gameDate).getTime() - new Date(a.gameDate).getTime())
    .slice(0, 20);
}

export async function getGameShots(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);
  const shots = extractShots(pbp);

  // Get roster info for player names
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

//get corsi for a game
export async function getGameCorsi(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);

  // Corsi events: shots on goal, missed shots, blocked shots, goals.
  const corsiEvents = ['shot-on-goal', 'missed-shot', 'blocked-shot', 'goal'];
  const homeTeamId = pbp.homeTeam.id;

  let homeCorsi = 0;
  let awayCorsi = 0;

  const flow = pbp.plays
    .filter(play =>
      corsiEvents.includes(play.typeDescKey) &&
      play.periodDescriptor.periodType !== 'SO' &&
      play.details?.eventOwnerTeamId !== undefined)
    .map(play => {
      play.details!.eventOwnerTeamId === homeTeamId ? homeCorsi++ : awayCorsi++;
      return {
        period: play.periodDescriptor.number,
        time: play.timeInPeriod,
        timeRemaining: play.timeRemaining,
        type: play.typeDescKey,
        situationCode: play.situationCode,
        homeCorsi,
        awayCorsi,
        differential: homeCorsi - awayCorsi,
      };
    });

  const total = homeCorsi + awayCorsi;
  return {
    homeCorsi,
    awayCorsi,
    corsiFor: homeCorsi,
    corsiAgainst: awayCorsi,
    corsiPercent: total ? (homeCorsi / total) * 100 : 50,
    flow,
  };
}

// Get Oilers goal scorers for a game.
export async function getGameScorers(gameId: number) {
  const pbp = await getGamePlayByPlay(gameId);

  // Build roster map for player names
  const rosterMap = new Map(
    pbp.rosterSpots.map(player => [
      player.playerId,
      {
        name: `${player.firstName.default} ${player.lastName.default}`,
        teamId: player.teamId
      }
    ])
  );

  // Extract goals from play-by-play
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

  // Oilers team ID
  const OILERS_TEAM_ID = 22;

  // Filter to only Oilers goals
  const oilersGoals = goals.filter(goal => goal.teamId === OILERS_TEAM_ID);

  // Count goals per player
  const scorerCounts = oilersGoals.reduce((acc, goal) => {
    const key = goal.name;
    if (!acc[key]) {
      acc[key] = { name: goal.name, goals: 0, teamId: goal.teamId };
    }
    acc[key].goals++;
    return acc;
  }, {} as Record<string, { name: string; goals: number; teamId?: number }>);

  // Convert to array and sort by goals descending
  return Object.values(scorerCounts)
    .sort((a, b) => b.goals - a.goals);
}