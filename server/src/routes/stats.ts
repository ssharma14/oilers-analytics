import { Router } from 'express';
import { getTeamStats } from '../services/nhlApi';
import { getGameCorsi } from '../services/gameData';
import { requireNumericParam } from '../validation';

const router = Router();

// GET /api/stats/team
router.get('/team', async (req, res) => {
  try {
    const stats = await getTeamStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching team stats:', error);
    res.status(500).json({ error: 'Failed to fetch team stats' });
  }
});

// GET /api/stats/corsi/:gameId
router.get('/corsi/:gameId', requireNumericParam('gameId'), async (req, res) => {
  try {
    const gameId = Number(req.params.gameId);
    res.json(await getGameCorsi(gameId));
  } catch (error) {
    console.error('Error calculating Corsi:', error);
    res.status(500).json({ error: 'Failed to calculate Corsi' });
  }
});

export default router;
