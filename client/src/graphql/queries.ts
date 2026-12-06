import { gql, type TypedDocumentNode } from '@apollo/client';
import type {
  CorsiData,
  Game,
  GameScorer,
  NHLPlayerResponse,
  Player,
  Shot,
  TeamStats,
} from '../types/hockey';

// playerId is the cache key for PlayerStats
export const PLAYER_STATS_FIELDS = gql`
  fragment PlayerStatsFields on PlayerStats {
    playerId
    firstName { default }
    lastName { default }
    featuredStats {
      regularSeason {
        subSeason { goals assists points shots plusMinus }
      }
    }
    careerTotals {
      regularSeason { avgToi }
    }
  }
`;

export type PlayerStatsData = NHLPlayerResponse & { playerId: number };

export interface DashboardData {
  roster: Player[];
  teamStats: TeamStats | null;
  games: Game[];
  player1: PlayerStatsData | null;
  player2: PlayerStatsData | null;
}

export interface DashboardVars {
  season?: string;
  p1: number;
  p2: number;
}

export const DASHBOARD_QUERY: TypedDocumentNode<DashboardData, DashboardVars> = gql`
  query Dashboard($season: String, $p1: Int!, $p2: Int!) {
    roster {
      id
      firstName { default }
      lastName { default }
      positionCode
      sweaterNumber
      headshot
    }
    teamStats {
      gamesPlayed
      wins
      losses
      otLosses
      points
      goalsFor
      goalsAgainst
      teamName { default }
      teamAbbrev { default }
    }
    games(season: $season) {
      id
      gameDate
      gameState
      homeTeam { id abbrev score }
      awayTeam { id abbrev score }
    }
    player1: player(id: $p1) { ...PlayerStatsFields }
    player2: player(id: $p2) { ...PlayerStatsFields }
  }
  ${PLAYER_STATS_FIELDS}
`;

export interface GameDetailData {
  game: {
    id: number;
    shots: Shot[];
    corsi: CorsiData;
    scorers: GameScorer[];
  } | null;
}

export const GAME_DETAIL_QUERY: TypedDocumentNode<GameDetailData, { id: number }> = gql`
  query GameDetail($id: Int!) {
    game(id: $id) {
      id
      shots { eventId period time type x y shooterId shooterName shotType }
      corsi {
        homeCorsi
        awayCorsi
        corsiFor
        corsiAgainst
        corsiPercent
        flow { period time timeRemaining type homeCorsi awayCorsi differential }
      }
      scorers { name goals teamId }
    }
  }
`;

export const PLAYER_STATS_QUERY: TypedDocumentNode<
  { player: PlayerStatsData | null },
  { id: number }
> = gql`
  query PlayerStats($id: Int!) {
    player(id: $id) { ...PlayerStatsFields }
  }
  ${PLAYER_STATS_FIELDS}
`;

export interface TrendsData {
  games: { id: number; corsi: { corsiPercent: number } }[];
}

export const TRENDS_QUERY: TypedDocumentNode<TrendsData, { season?: string }> = gql`
  query Trends($season: String) {
    games(season: $season, limit: 10) {
      id
      corsi { corsiPercent }
    }
  }
`;
