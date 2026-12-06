import { Router } from 'express';
import { getGamePlayByPlay, getGameLanding } from '../services/nhlApi';
import { getRecentGames, getGameShots, getGameScorers } from '../services/gameData';
import { parseSeason, requireNumericParam } from '../validation';

const router = Router();

// GET /api/games - Get Oilers schedule
router.get('/', async (req, res) => {
  try {
    const season = parseSeason(req.query.season);
    if (season === null) {
      res.status(400).json({ error: 'Invalid season' });
      return;
    }
    res.json(await getRecentGames(season));
  } catch (error) {
    console.error('Error fetching games:', error);
    res.status(500).json({ error: 'Failed to fetch games' });
  }
});

// GET /api/games/:id - Get specific game details
router.get('/:id', requireNumericParam('id'), async (req, res) => {
  try {
    const gameId = Number(req.params.id);
    const landing = await getGameLanding(gameId);
    res.json(landing);
  } catch (error) {
    console.error('Error fetching game:', error);
    res.status(500).json({ error: 'Failed to fetch game' });
  }
});

// GET /api/games/:id/shots - Get shots for a game
router.get('/:id/shots', requireNumericParam('id'), async (req, res) => {
  try {
    const gameId = Number(req.params.id);
    res.json(await getGameShots(gameId));
  } catch (error) {
    console.error('Error fetching shots:', error);
    res.status(500).json({ error: 'Failed to fetch shots' });
  }
});

// GET /api/games/:id/play-by-play - Get full play-by-play
router.get('/:id/play-by-play', requireNumericParam('id'), async (req, res) => {
  try {
    const gameId = Number(req.params.id);
    const pbp = await getGamePlayByPlay(gameId);
    res.json(pbp);
  } catch (error) {
    console.error('Error fetching play-by-play:', error);
    res.status(500).json({ error: 'Failed to fetch play-by-play' });
  }
});

// GET /api/games/:id/scorers - Get goal scorers for a game
router.get('/:id/scorers', requireNumericParam('id'), async (req, res) => {
  try {
    const gameId = Number(req.params.id);
    res.json(await getGameScorers(gameId));
  } catch (error) {
    console.error('Error fetching scorers:', error);
    res.status(500).json({ error: 'Failed to fetch scorers' });
  }
});

export default router;
