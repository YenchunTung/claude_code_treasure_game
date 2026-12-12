import { ScoreSummary } from '../lib/api';

interface ScorePanelProps {
  summary: ScoreSummary | null;
}

export function ScorePanel({ summary }: ScorePanelProps) {
  if (!summary || summary.gamesPlayed === 0) return null;

  return (
    <div className="mb-8 p-4 bg-amber-200/80 backdrop-blur-sm rounded-lg shadow-lg border-2 border-amber-400 w-full max-w-md">
      <div className="flex justify-between text-amber-900 mb-2">
        <span>
          🏆 Best: <span className="text-green-600">${summary.bestScore}</span>
        </span>
        <span>🎮 Games: {summary.gamesPlayed}</span>
      </div>
      <div className="text-sm text-amber-800">
        <span className="mr-2">Recent:</span>
        {summary.recent.slice(0, 5).map((entry) => (
          <span
            key={entry.id}
            className={`inline-block mx-1 px-2 py-0.5 rounded-full border text-xs ${
              entry.result === 'Win'
                ? 'bg-green-100 text-green-800 border-green-300'
                : entry.result === 'Tie'
                ? 'bg-gray-100 text-gray-800 border-gray-300'
                : 'bg-red-100 text-red-800 border-red-300'
            }`}
          >
            ${entry.score}
          </span>
        ))}
      </div>
    </div>
  );
}
