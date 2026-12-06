export interface Player {
  id: number;
  firstName: { default: string };
  lastName: { default: string };
  positionCode: string;
  sweaterNumber: number;
  headshot: string;
}

export interface PlayerStats {
  playerId: number;
  firstName: { default: string };
  lastName: { default: string };
  position: string;
  teamAbbrev: string;
  headshot: string;
  featuredStats?: {
    regularSeason?: {
      subSeason?: SeasonStats;
      career?: SeasonStats;
    };
  };
}

export interface SeasonStats {
  gamesPlayed: number;
  goals: number;
  assists: number;
  points: number;
  plusMinus: number;
  pim: number;
  gameWinningGoals: number;
  otGoals: number;
  shots: number;
  shootingPctg: number;
  powerPlayGoals: number;
  powerPlayPoints: number;
  shorthandedGoals: number;
  shorthandedPoints: number;
  avgToi?: string;
}

export interface Game {
  id: number;
  gameDate: string;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  gameState: string;
  periodDescriptor?: {
    number: number;
    periodType: string;
  };
}

export interface TeamInfo {
  id: number;
  abbrev: string;
  placeName?: { default: string };
  score?: number;
  logo?: string;
}

export interface Shot {
  eventId: number;
  period: number;
  time: string;
  type: 'shot-on-goal' | 'missed-shot' | 'blocked-shot' | 'goal';
  x: number;
  y: number;
  shooterId?: number;
  shooterName?: string;
  shotType?: string;
  xG?: number;
}

// home/away are by venue; for/against/percent/differential are from EDM's side
export interface CorsiData {
  homeCorsi: number;
  awayCorsi: number;
  corsiFor: number;
  corsiAgainst: number;
  corsiPercent: number;
  flow: CorsiFlowPoint[];
}

export interface CorsiFlowPoint {
  period: number;
  time: string;
  timeRemaining: string;
  type: string;
  homeCorsi: number;
  awayCorsi: number;
  differential: number;
}

export interface GameScorer {
  name: string;
  goals: number;
  teamId?: number;
}

export interface XGLeader {
  name: string;
  goals: number;
  xG: number;
  difference: number;
}

export interface TeamStats {
  teamName: { default: string };
  teamAbbrev: { default: string };
  gamesPlayed: number;
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  pointPctg: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifferential: number;
  regulationWins: number;
  regulationPlusOtWins: number;
}

export interface PlayerComparisonData {
  name: string;
  goals: number;
  assists: number;
  points: number;
  shots: number;
  plusMinus: number;
  toi: number;
}

export interface NHLPlayerResponse {
  firstName: { default: string };
  lastName: { default: string };
  featuredStats?: {
    regularSeason?: {
      subSeason?: {
        goals?: number;
        assists?: number;
        points?: number;
        shots?: number;
        plusMinus?: number;
      };
    };
  };
  careerTotals?: {
    regularSeason?: {
      avgToi?: string;
    };
  };
}
