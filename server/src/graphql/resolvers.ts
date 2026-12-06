import { GraphQLError } from 'graphql';
import { getOilersRoster, getPlayerStats, getGamePlayByPlay, getTeamStats, type GameInfo } from '../services/nhlApi';
import { getRecentGames, getGameShots, getGameCorsi, getGameScorers } from '../services/gameData';
import { parseSeason } from '../validation';
import axios from 'axios';

// An id the NHL doesn't know comes back as a 404: answer null, not an error.
async function nullIfNotFound<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export const resolvers = {
  Query: {
    roster: () => getOilersRoster(),
    teamStats: () => getTeamStats(),
    games: (_parent: unknown, args: { season: string }) => {
      const season = parseSeason(args.season);
      if (season === null) {
        throw new GraphQLError('Invalid season', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      return getRecentGames(season);
    },
    // player(id) and game(id). Check id > 0, and return null on an NHL 404.
    player: (_parent: unknown, args: { id: number }) => {
      if (args.id <= 0) {
        throw new GraphQLError('Invalid player id', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      return nullIfNotFound(() => getPlayerStats(args.id));
    },
    game: (_parent: unknown, args: { id: number }) => {
      if (args.id <= 0) {
        throw new GraphQLError('Invalid game id', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      return nullIfNotFound(() => getGamePlayByPlay(args.id));
    },
  },
  Game: {
    shots: (game: GameInfo) => getGameShots(game.id),
    corsi: (game: GameInfo) => getGameCorsi(game.id),
    scorers: (game: GameInfo) => getGameScorers(game.id),
  },
};