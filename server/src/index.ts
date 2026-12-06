import express from 'express';
import cors from 'cors';
import playersRouter from './routes/players';
import gamesRouter from './routes/games';
import statsRouter from './routes/stats';
import { parseIdQuery, parseSeason } from './validation';
import { getOilersRoster, getTeamStats, getPlayerStats } from './services/nhlApi';
import { getRecentGames } from './services/gameData';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import { typeDefs } from './graphql/schema';
import { resolvers } from './graphql/resolvers';

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration - restrict to allowed origins in production
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:5173', 'http://localhost:3001', 'https://sshrishti.com', 'https://www.sshrishti.com'], 
};
app.use(cors(corsOptions));
app.use(express.json());

// Routes
app.use('/api/players', playersRouter);
app.use('/api/games', gamesRouter);
app.use('/api/stats', statsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Combined initial data endpoint - fetches all data needed on page load in one request
// This significantly reduces cold-start impact by batching all initial API calls
app.get('/api/initial', async (req, res) => {
  try {
    const season = parseSeason(req.query.season);
    const player1Id = parseIdQuery(req.query.player1, 8478402); // McDavid
    const player2Id = parseIdQuery(req.query.player2, 8477934); // Draisaitl
    if (season === null || player1Id === null || player2Id === null) {
      res.status(400).json({ error: 'Invalid season or player id' });
      return;
    }

    // Fetch all initial data in parallel
    const [roster, teamStats, completedGames, player1Stats, player2Stats] = await Promise.all([
      getOilersRoster(),
      getTeamStats(),
      getRecentGames(season),
      getPlayerStats(player1Id),
      getPlayerStats(player2Id),
    ]);

    res.json({
      roster,
      teamStats,
      games: completedGames,
      player1Stats,
      player2Stats,
    });
  } catch (error) {
    console.error('Error fetching initial data:', error);
    res.status(500).json({ error: 'Failed to fetch initial data' });
  }
});

// Mount GraphQL on `/api/graphql` and share the same CORS settings.
const startServer = async () => {
  const apolloServer = new ApolloServer({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
  });
  await apolloServer.start();

  app.use('/api/graphql', expressMiddleware(apolloServer));

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});


