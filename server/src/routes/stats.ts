import { Router } from 'express';
import { getTeamStats, getGamePlayByPlay } from '../services/nhlApi';
import { requireNumericParam } from '../validation';

const router = Router();

// GET /api/stats/team - Get team standings/stats
router.get('/team', async (req, res) => {
  try {
    const stats = await getTeamStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching team stats:', error);
    res.status(500).json({ error: 'Failed to fetch team stats' });
  }
});

// GET /api/stats/corsi/:gameId - Corsi (all shot attempts) for a game
router.get('/corsi/:gameId', requireNumericParam('gameId'), async (req, res) => {
  try {
    const gameId = Number(req.params.gameId);
    const pbp = await getGamePlayByPlay(gameId);

    // Corsi events: shots on goal, missed shots, blocked shots, goals.
    // eventOwnerTeamId is the team that took the attempt (checked against
    // real NHL data: for blocked shots it is the shooting team, not the
    // blocker). Shootout attempts aren't part of Corsi.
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
    res.json({
      homeCorsi,
      awayCorsi,
      corsiFor: homeCorsi,
      corsiAgainst: awayCorsi,
      corsiPercent: total ? (homeCorsi / total) * 100 : 50,
      flow,
    });
  } catch (error) {
    console.error('Error calculating Corsi:', error);
    res.status(500).json({ error: 'Failed to calculate Corsi' });
  }
});

// GET /api/stats/xg-leaders - Get top scorers with xG comparison
router.get('/xg-leaders', async (req, res) => {
  try {
    // This would ideally pull from MoneyPuck CSV data
    // For now, return sample data structure
    const leaders = [
      { name: 'Connor McDavid', goals: 32, xG: 28.5, difference: 3.5 },
      { name: 'Leon Draisaitl', goals: 29, xG: 26.2, difference: 2.8 },
      { name: 'Zach Hyman', goals: 22, xG: 24.1, difference: -2.1 },
      { name: 'Ryan Nugent-Hopkins', goals: 15, xG: 13.8, difference: 1.2 },
      { name: 'Evan Bouchard', goals: 12, xG: 10.5, difference: 1.5 }
    ];
    res.json(leaders);
  } catch (error) {
    console.error('Error fetching xG leaders:', error);
    res.status(500).json({ error: 'Failed to fetch xG leaders' });
  }
});

export default router;
