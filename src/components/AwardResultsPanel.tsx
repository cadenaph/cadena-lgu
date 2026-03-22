import { useEffect, useState } from 'react';
import { Trophy, CheckCircle2, XCircle } from 'lucide-react';

export function AwardResultsPanel({ procurementId }: { procurementId: string }) {
  const [bids, setBids] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/bids/results/${procurementId}`)
      .then(res => res.json())
      .then(data => {
        if (data.bids) setBids(data.bids);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [procurementId]);

  if (loading) return <div className="text-xs text-muted animate-pulse">Loading evaluation results...</div>;
  if (bids.length === 0) return <div className="text-xs text-muted">No bids were evaluated for this project.</div>;

  return (
    <div className="mt-4 pt-4 border-t border-white/10">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3 flex items-center gap-2">
        <Trophy size={14} className="text-accent-purple" />
        Official Evaluation Results
      </h4>
      <div className="space-y-2">
        {bids.map((bid, index) => {
          const isWinner = bid.is_winning_bid === 1 || bid.is_winning_bid === true;
          const combinedScore = ((bid.technical_score || 0) + (bid.financial_score || 0)).toFixed(1);

          return (
            <div 
              key={bid.id} 
              className={`p-3 rounded-lg flex items-center justify-between border ${
                isWinner 
                  ? 'bg-accent-purple/10 border-accent-purple/30' 
                  : 'bg-black/20 border-white/5'
              }`}
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className={`font-bold font-outfit text-sm ${isWinner ? 'text-white' : 'text-gray-300'}`}>
                    {bid.company_name}
                  </span>
                  {isWinner && (
                    <span className="bg-accent-purple text-white text-[9px] uppercase px-1.5 py-0.5 rounded font-bold shadow-[0_0_10px_rgba(168,85,247,0.4)]">
                      Winner
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted mt-1 flex gap-3">
                  <span>Tech: <span className="text-gray-300">{bid.technical_score || 0}/100</span></span>
                  <span>Fin: <span className="text-gray-300">{bid.financial_score || 0}/100</span></span>
                </div>
              </div>
              <div className="text-right flex items-center gap-3">
                <div className="flex flex-col items-end">
                  <span className="text-[9px] uppercase text-muted">Total Score</span>
                  <span className={`font-mono font-bold ${isWinner ? 'text-accent-purple text-lg' : 'text-gray-400 text-sm'}`}>
                    {combinedScore}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
