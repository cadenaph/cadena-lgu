'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FileText, FileCheck2, AlertCircle } from 'lucide-react';
import { Button, Input } from '@/components/ui';

export default function EvaluateProcurementPage() {
  const params = useParams();
  const router = useRouter();
  const procurementId = params.id as string;

  const [procurement, setProcurement] = useState<any>(null);
  const [bids, setBids] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Evaluation State
  const [activeBidIdx, setActiveBidIdx] = useState(0);
  const [viewPdfHash, setViewPdfHash] = useState<string | null>(null);
  const [evaluationScores, setEvaluationScores] = useState<Record<string, { tech: number, fin: number }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/procurements/${procurementId}/evaluate`)
      .then(res => res.json())
      .then(data => {
        if (data.procurement) {
          setProcurement(data.procurement);
          setBids(data.bids || []);

          // Pre-fill existing evaluation scores if any happen to exist
          const initialScores: any = {};
          (data.bids || []).forEach((b: any) => {
            initialScores[b.id] = { tech: b.technical_score || 0, fin: b.financial_score || 0 };
          });
          setEvaluationScores(initialScores);
        }
        setIsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsLoading(false);
      });
  }, [procurementId]);

  const submitEvaluation = async () => {
    // Ensure all bids have been given a score before allowing submission
    const allScored = bids.every(b => {
      const s = evaluationScores[b.id];
      return s && s.tech > 0 && s.fin > 0;
    });

    if (!allScored) {
      alert("Please ensure every vendor bid has been assigned both a Technical and Financial score greater than 0 before finalizing the evaluation.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = bids.map(b => ({
        bid_id: b.id,
        tech_score: evaluationScores[b.id].tech,
        fin_score: evaluationScores[b.id].fin
      }));

      const res = await fetch(`/api/procurements/${procurementId}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluations: payload })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      alert('All evaluations have been cryptographically sealed and finalized.');
      router.push('/procurements');
    } catch (err: any) {
      alert(err.message);
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="p-12 text-center text-muted">Loading Evaluation Space...</div>;
  if (!procurement) return <div className="p-12 text-center text-accent-danger">Procurement project not found.</div>;

  const currentBid = bids[activeBidIdx];

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in pb-24">
      <Button variant="ghost" className="mb-4 text-xs" onClick={() => router.push('/procurements')}>
        <ArrowLeft size={14} className="mr-2" /> Back to Dashboard
      </Button>

      <div className="flex flex-col md:flex-row gap-6">

        {/* Left Column: Bids Navigation & Project Info */}
        <div className="w-full md:w-1/3 xl:w-1/4 space-y-4">
          <div className="glass-panel p-5 sticky top-6">
            <h2 className="text-xl font-outfit font-bold mb-2 break-words">{procurement.title}</h2>
            <div className="flex justify-between items-end border-t border-white/5 pt-3 mt-3">
              <div>
                <p className="text-[10px] uppercase text-secondary">Target ABC</p>
                <p className="font-mono text-sm text-accent-cyan">₱ {procurement.abc.toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase text-secondary">Total Bids</p>
                <p className="font-mono text-sm text-white">{bids.length}</p>
              </div>
            </div>
          </div>

          <div className="glass-panel p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted mb-3 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent-blue"></span> Vendor Submissions
            </h3>

            {bids.length === 0 ? (
              <div className="text-center py-8 text-xs text-secondary border border-dashed border-white/10 rounded">
                No bids were submitted prior to the expiration timer.
              </div>
            ) : (
              <div className="space-y-2">
                {bids.map((bid, idx) => {
                  const isScored = evaluationScores[bid.id]?.tech > 0 && evaluationScores[bid.id]?.fin > 0;
                  return (
                    <div
                      key={bid.id}
                      onClick={() => { setActiveBidIdx(idx); setViewPdfHash(null); }}
                      className={`p-3 rounded border cursor-pointer transition-all ${activeBidIdx === idx ? 'bg-accent-blue/10 border-accent-blue shadow-[0_0_15px_rgba(59,130,246,0.1)]' : 'bg-black/40 border-white/5 hover:border-white/20'}`}
                    >
                      <div className="flex justify-between items-center">
                        <p className={`text-sm font-semibold truncate ${activeBidIdx === idx ? 'text-white' : 'text-secondary'}`}>
                          {bid.company_name}
                        </p>
                        {isScored ? <CheckCircle2 size={14} className="text-accent-green" /> : <AlertCircle size={14} className="text-accent-warning" />}
                      </div>
                      <p className="text-[10px] font-mono text-muted mt-1 truncate">ID: {bid.id}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {bids.length > 0 && (
              <Button
                className="w-full mt-6 bg-accent-blue hover:bg-accent-blue/80 text-white"
                onClick={submitEvaluation}
                isLoading={isSubmitting}
              >
                Finalize All Evaluations
              </Button>
            )}
          </div>
        </div>

        {/* Right Column: Focus Evaluation Area */}
        <div className="w-full md:w-2/3 xl:w-3/4">
          {currentBid ? (
            <div className="glass-panel p-6 min-h-[600px] flex flex-col">

              <div className="flex justify-between items-start mb-6 border-b border-white/10 pb-6 shrink-0">
                <div>
                  <h2 className="text-2xl font-outfit font-bold flex items-center gap-2 mb-1">
                    <CheckCircle2 className="text-accent-cyan" size={24} /> {currentBid.company_name}
                  </h2>
                  <p className="text-xs font-mono text-secondary">Bid Identifier: {currentBid.id}</p>
                </div>
                <div className="text-right bg-accent-cyan/10 px-4 py-2 rounded-lg border border-accent-cyan/20">
                  <p className="text-[10px] uppercase tracking-wider text-accent-cyan mb-1">Proposed Extracted Value</p>
                  <p className="font-mono font-bold text-lg">₱ {currentBid.amount.toLocaleString()}</p>
                </div>
              </div>

              {/* Scoring Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 shrink-0">
                <div className="bg-black/40 p-5 rounded-lg border border-white/5 shadow-inner">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-xs uppercase tracking-wider text-secondary flex items-center gap-2">
                      <FileText size={14} className="text-white" /> Technical Quality Score
                    </label>
                    <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded text-white font-mono">Max 100</span>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Enter Score (0-100)"
                    className="text-lg"
                    value={evaluationScores[currentBid.id]?.tech || ''}
                    onChange={(e) => setEvaluationScores(prev => ({
                      ...prev,
                      [currentBid.id]: { ...prev[currentBid.id], tech: parseFloat(e.target.value) || 0 }
                    }))}
                  />
                  <div className="mt-3 flex justify-between items-center">
                    <p className="text-[10px] text-muted font-mono truncate max-w-[150px]" title={currentBid.technical_proposal_hash}>Hash: {currentBid.technical_proposal_hash || 'N/A'}</p>
                    <Button type="button" variant="ghost" className="text-[10px] h-6 px-3 bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/20" onClick={() => setViewPdfHash(currentBid.technical_proposal_hash)}>
                      Inspect Architecture PDF
                    </Button>
                  </div>
                </div>

                <div className="bg-black/40 p-5 rounded-lg border border-white/5 shadow-inner">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-xs uppercase tracking-wider text-secondary flex items-center gap-2">
                      <FileCheck2 size={14} className="text-white" /> Financial Efficiency Score
                    </label>
                    <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded text-white font-mono">Max 100</span>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Enter Score (0-100)"
                    className="text-lg"
                    value={evaluationScores[currentBid.id]?.fin || ''}
                    onChange={(e) => setEvaluationScores(prev => ({
                      ...prev,
                      [currentBid.id]: { ...prev[currentBid.id], fin: parseFloat(e.target.value) || 0 }
                    }))}
                  />
                  <div className="mt-3 flex justify-between items-center">
                    <p className="text-[10px] text-muted font-mono truncate max-w-[150px]" title={currentBid.financial_proposal_hash}>Hash: {currentBid.financial_proposal_hash || 'N/A'}</p>
                    <Button type="button" variant="ghost" className="text-[10px] h-6 px-3 bg-accent-green/10 text-accent-green hover:bg-accent-green/20" onClick={() => setViewPdfHash(currentBid.financial_proposal_hash)}>
                      Inspect Ledger PDF
                    </Button>
                  </div>
                </div>
              </div>

              {/* PDF Viewer Pane */}
              {viewPdfHash ? (
                <div className="flex-1 bg-black/60 rounded-xl border border-white/10 overflow-hidden relative flex flex-col min-h-[500px]">
                  <div className="p-3 bg-black/80 border-b border-white/10 flex justify-between items-center shrink-0 z-10 shadow-md">
                    <div className="flex items-center gap-3">
                      <span className="w-2 h-2 rounded-full bg-accent-green animate-pulse"></span>
                      <p className="font-mono text-xs text-secondary truncate max-w-sm">Viewing: {viewPdfHash}</p>
                    </div>
                    <Button variant="ghost" className="shrink-0 h-7 px-3 text-[10px]" onClick={() => setViewPdfHash(null)}>
                      Close Viewer Overlay
                    </Button>
                  </div>
                  <iframe src={`/uploads/${viewPdfHash}.pdf`} className="w-full h-full border-none flex-1 bg-[#525659] min-h-[500px]" title="PDF Viewer" />
                </div>
              ) : (
                <div className="flex-1 rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center text-secondary opacity-50 p-6 text-center min-h-[300px] bg-black/20">
                  <FileText size={48} className="mb-4 opacity-20" />
                  <p className="text-sm">Select "Inspect PDF" on either the Technical or Financial documents above to load the cryptographically sealed file into this secure viewer.</p>
                </div>
              )}

            </div>
          ) : (
            <div className="glass-panel p-12 text-center text-muted flex flex-col items-center justify-center min-h-[600px]">
              <FileText size={48} className="mb-4 opacity-20" />
              <p>No bids available for evaluation.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
