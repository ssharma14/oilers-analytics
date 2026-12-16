import { useState } from 'react';
import { useAsk } from '../../hooks/useAsk';

export function AskBox() {
  const [question, setQuestion] = useState('');
  const { ask, answer, sources, loading, error } = useAsk();

  return (
    <div className="chart-container">
      <h2 className="text-lg font-semibold mb-4 text-oilers-orange">Ask about the season</h2>
      <form
        className="flex gap-3"
        onSubmit={(e) => { e.preventDefault(); if (question.trim()) ask(question.trim()); }}
      >
        <label htmlFor="ask-input" className="sr-only">Question</label>
        <input
          id="ask-input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="e.g. How have the Oilers played in their last 5 games?"
          className="flex-1 rounded px-3 py-2 bg-surface-light text-white"
        />
        <button type="submit" disabled={loading} className="px-4 py-2 rounded bg-oilers-orange text-oilers-navy font-semibold">
          {loading ? 'Thinking…' : 'Ask'}
        </button>
      </form>

      <div aria-live="polite" className="mt-4">
        {error && <p className="text-gray-400">{error}</p>}
        {answer && <p>{answer}</p>}
        {sources.length > 0 && (
          <details className="mt-3 text-sm text-gray-400">
            <summary>Sources ({sources.length})</summary>
            <ul className="mt-2 list-disc pl-5 space-y-1">
              {sources.map((s) => <li key={s.docId}>{s.text}</li>)}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}