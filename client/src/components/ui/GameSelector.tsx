import type { Game } from "../../types/hockey";

interface GameSelectorProps {
  games: Game[],
  selectedGameId: number | null;
  onSelect: (gameId: number) => void;
  loading?: boolean;
}

function formatGameLabel(game: Game): string {
  // gameDate is parsed as UTC midnight, so format in UTC or it shows a day early
  const date = new Date(game.gameDate).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric'
  });

  const isHome = game.homeTeam.abbrev === 'EDM';
  const [edm, opp] = isHome ? [game.homeTeam, game.awayTeam] : [game.awayTeam, game.homeTeam];
  const location = isHome ? 'vs' : '@';

  // EDM's score first
  const score = edm.score !== undefined ? `${edm.score}-${opp.score}` : '';

  return `${date} ${location} ${opp.abbrev} ${score}`.trim();
}

export function GameSelector ({ games, selectedGameId, onSelect, loading }: GameSelectorProps) {
  if (loading) {
    return (
      <div className="animate-pulse bg-surface-light rounded-lg h-10 w-64"></div>
    );
  }

  return (
    <select
      aria-label="Game"
      value={selectedGameId || ''}
      onChange={(e) => onSelect(Number(e.target.value))}
      className="bg-surface border border-surface-light rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-oilers-orange focus-visible:ring-2 focus-visible:ring-oilers-orange transition-colors max-w-full"
    >
      <option value="">Select a game...</option>
      {games.map((game) => (
        <option key={game.id} value={game.id}>
          {formatGameLabel(game)}
        </option>
      ))}
    </select>
  );
}