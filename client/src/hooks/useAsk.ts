import { useState } from 'react';
import axios from 'axios';
import { API_BASE } from './useNHLData';

export type AskSource = { docId: string; text: string };

export function useAsk() {
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<AskSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(question: string) {
    setLoading(true);
    setError(null);
    try {
      // first question loads the embedding model on the server, so allow time
      const { data } = await axios.post(`${API_BASE}/ask`, { question }, { timeout: 60000 });
      setAnswer(data.answer);
      setSources(data.sources);
    } catch (e) {
      const msg = axios.isAxiosError(e) ? e.response?.data?.error : undefined;
      setError(msg ?? 'Ask is unavailable right now');
      setAnswer(null);
      setSources([]);
    } finally {
      setLoading(false);
    }
  }

  return { ask, answer, sources, loading, error };
}
