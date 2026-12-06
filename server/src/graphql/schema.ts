export const typeDefs = `#graphql
type LocalizedText { default: String! }

  type Player {
    id: Int!
    firstName: LocalizedText!
    lastName: LocalizedText!
    positionCode: String!
    sweaterNumber: Int
    headshot: String
  }

  type TeamInfo { id: Int  abbrev: String!  score: Int  logo: String }

  type Shot {
    eventId: Int!  period: Int!  time: String!  type: String!
    x: Float!  y: Float!  shooterId: Int  shooterName: String!  shotType: String
  }

  type Game {
    id: Int!
    gameDate: String!
    gameState: String!
    homeTeam: TeamInfo!
    awayTeam: TeamInfo!
    shots: [Shot!]!
    corsi: Corsi!
    scorers: [GameScorer!]!
  }

  # homeCorsi and awayCorsi are by venue. corsiFor, corsiAgainst,
  # corsiPercent and CorsiFlow.differential are from the Oilers' side.
  type Corsi {
    homeCorsi: Int!
    awayCorsi: Int!
    corsiFor: Int!
    corsiAgainst: Int!
    corsiPercent: Float!
    flow: [CorsiFlow!]!
  }

  type CorsiFlow {
    period: Int!
    time: String!
    timeRemaining: String!
    type: String!
    situationCode: String
    homeCorsi: Int!
    awayCorsi: Int!
    differential: Int!
  }

   type GameScorer {
    name: String!
    goals: Int!
    teamId: Int
  }

  type SeasonTotals { goals: Int  assists: Int  points: Int  shots: Int  plusMinus: Int }
  type RegularSeasonStats { subSeason: SeasonTotals }
  type FeaturedStats { regularSeason: RegularSeasonStats }
  type CareerRegularSeason { avgToi: String }
  type CareerTotals { regularSeason: CareerRegularSeason }

  type PlayerStats {
    playerId: Int!
    firstName: LocalizedText!
    lastName: LocalizedText!
    featuredStats: FeaturedStats
    careerTotals: CareerTotals
  }

  type TeamStats {
    gamesPlayed: Int!
    wins: Int!
    losses: Int!
    otLosses: Int!
    points: Int!
    goalsFor: Int!
    goalsAgainst: Int!
    teamName: LocalizedText!,
    teamAbbrev: LocalizedText!
    pointPctg: Float!
  }

  type Query {
    roster: [Player!]!
    player(id: Int!): PlayerStats
    games(season: String = "now"): [Game!]!
    game(id: Int!): Game
    teamStats: TeamStats
  }
`;