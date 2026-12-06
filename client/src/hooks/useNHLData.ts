import { useState, useEffect } from 'react';
import axios from 'axios';
import { useQuery } from '@apollo/client/react';
import {
  DASHBOARD_QUERY,
  GAME_DETAIL_QUERY,
  PLAYER_STATS_QUERY,
} from '../graphql/queries';

// Use relative URL in development (proxied by Vite), absolute URL in production
const API_BASE = import.meta.env.DEV
  ? '/api'
  : 'https://oilers-analytics-api.onrender.com/api';

// Server connection status
export type ServerStatus = 'connecting' | 'connected' | 'error';

// Hook to wake up the server and track connection status
export function useServerWarmup() {
  const [status, setStatus] = useState<ServerStatus>('connecting');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const maxRetries = 3;

    const pingServer = async () => {
      try {
        await axios.get(`${API_BASE}/health`, { timeout: 60000 }); // 60s timeout for cold start
        if (!cancelled) setStatus('connected');
      } catch {
        if (!cancelled) {
          if (retryCount < maxRetries) {
            setRetryCount(prev => prev + 1);
            // Retry after a short delay
            setTimeout(pingServer, 2000);
          } else {
            setStatus('error');
          }
        }
      }
    };

    pingServer();
    return () => { cancelled = true; };
  }, [retryCount]);

  return { status, retryCount };
}

// Everything for the first load: roster, team stats, games and the two
// default players, in one GraphQL request.
export function useDashboardData(player1Id: number, player2Id: number, season?: string) {
  const { data, loading, error } = useQuery(DASHBOARD_QUERY, {
    variables: { p1: player1Id, p2: player2Id, season },
  });
  return { data: data ?? null, loading, error: error?.message ?? null };
}

// Shots, Corsi and scorers for one game. Replaces the three game hooks.
// While the next game loads, keep showing the previous one so the charts
// don't go blank. A game already opened comes from the cache, with no request.
export function useGameDetail(gameId: number | null) {
  const { data, previousData, loading, error } = useQuery(GAME_DETAIL_QUERY, {
    variables: { id: gameId ?? 0 },
    skip: gameId === null,
  });
  return {
    data: (data ?? previousData)?.game ?? null,
    loading,
    error: error?.message ?? null,
  };
}

// One player's stats. The two default players are already in the cache from
// the Dashboard query, so they don't cause another request.
export function usePlayerStats(playerId: number | null) {
  const { data, previousData, loading, error } = useQuery(PLAYER_STATS_QUERY, {
    variables: { id: playerId ?? 0 },
    skip: playerId === null,
  });
  return {
    data: (data ?? previousData)?.player ?? null,
    loading,
    error: error?.message ?? null,
  };
}
