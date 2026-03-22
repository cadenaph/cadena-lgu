'use client';

import { useEffect, useState, useRef, FormEvent } from 'react';
import { Briefcase, Gavel, FileCheck2, Clock, Upload, X, FileText, CheckCircle2 } from 'lucide-react';
import { Button, Input, Select, StatusBadge } from '@/components/ui';
import { AwardResultsPanel } from '@/components/AwardResultsPanel';
import Link from 'next/link';

export default function ProcurementsPage() {
  const [procurements, setProcurements] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Evaluation & Award State
  const [showAwardModal, setShowAwardModal] = useState<any>(null);
  const [bidsToAward, setBidsToAward] = useState<any[]>([]);

  // Contract Sign State
  const [showContractModal, setShowContractModal] = useState<any>(null);
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [bondFile, setBondFile] = useState<File | null>(null);
  const [mayorToken, setMayorToken] = useState<string>('');
  const [vendorToken, setVendorToken] = useState<string>('');
  const [bondAmount, setBondAmount] = useState<string>('');

  // Bidding Timer Display State
  const [activeTimers, setActiveTimers] = useState<Record<string, string>>({});

  const fetchData = () => {
    Promise.all([
      fetch('/api/procurements').then(res => res.json()),
      fetch('/api/vendors').then(res => res.json()),
      fetch('/api/departments').then(res => res.json())
    ]).then(([procData, vendorData, deptData]) => {
      setProcurements(procData.procurements || []);
      setVendors(vendorData.vendors?.filter((v: any) => v.is_approved === 1 || v.is_approved === true) || []);
      setDepartments(deptData.departments || []);
    });
  };

  useEffect(() => { fetchData(); }, []);

  // Countdown calculations
  useEffect(() => {
    const interval = setInterval(() => {
      // Local browser time
      const now = new Date().getTime();
      const updatedTimers: Record<string, string> = {};

      procurements.forEach(proc => {
        if (proc.status === 'AWARDED') {
          updatedTimers[proc.id] = 'Project Awarded';
          return;
        }
        
        if (proc.status === 'NTP_ISSUED') {
          updatedTimers[proc.id] = 'Evaluation Ended';
          return;
        }

        if (!proc.timeline_end) {
          updatedTimers[proc.id] = 'No Deadline Set';
          return;
        }

        // Ensure cross-browser timezone parity against Postgres strings
        // Append Z to enforce UTC parsing since Postgres might strip it
        const timelineString = proc.timeline_end.endsWith('Z') ? proc.timeline_end : `${proc.timeline_end}Z`;
        const timelineEnd = new Date(timelineString);
        const distance = timelineEnd.getTime() - now;
        
        if (distance <= 0) {
          updatedTimers[proc.id] = 'Evaluation Started';
          return;
        }

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);

        updatedTimers[proc.id] = `${days}d ${hours}h ${minutes}m ${seconds}s`;
      });

      setActiveTimers(updatedTimers);
    }, 1000);

    return () => clearInterval(interval);
  }, [procurements]);

  const generateFileHash = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };



  const handleOpenAward = async (proc: any) => {
    setShowAwardModal(proc);
    try {
      const res = await fetch(`/api/procurements/${proc.id}/evaluate`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Sort statically by technical score + financial score
      const sorted = (data.bids || []).sort((a: any, b: any) => {
        const scoreA = (a.technical_score || 0) + (a.financial_score || 0);
        const scoreB = (b.technical_score || 0) + (b.financial_score || 0);
        return scoreB - scoreA;
      });

      setBidsToAward(sorted);
    } catch (e: any) {
      console.error(e);
    }
  };

  const submitAward = async (winningBidId: string) => {
    if (!confirm('Seal the Contract Award on-chain? This action is immutable and will lock the evaluation metrics permanently.')) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/bids/award', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procurement_id: showAwardModal.id,
          winning_bid_id: winningBidId
        })
      });

      if (!res.ok) throw new Error((await res.json()).error);

      alert('Contract successfully awarded and broadcasted to the Transparency portal!');
      setShowAwardModal(null);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };
  const submitContractSigning = async (e: FormEvent) => {
    e.preventDefault();
    if (!showContractModal || !contractFile || !bondFile || !mayorToken || !vendorToken || !bondAmount) {
      alert('Please complete all contract fields and attach the mandatory documents.');
      return;
    }

    if (!confirm('Execute Contract? This transaction locks the Performance Bond and automatically triggers the 15% Mobilization Tranche.')) return;

    setIsSubmitting(true);
    try {
      const contractHash = await generateFileHash(contractFile);
      const bondHash = await generateFileHash(bondFile);

      // Upload files
      const contractData = new FormData();
      contractData.append('file', contractFile);
      contractData.append('hash', contractHash);
      await fetch('/api/upload', { method: 'POST', body: contractData });

      const bondData = new FormData();
      bondData.append('file', bondFile);
      bondData.append('hash', bondHash);
      await fetch('/api/upload', { method: 'POST', body: bondData });

      // Find the winning vendor's ID for this procurement
      const bidsRes = await fetch(`/api/procurements/${showContractModal.id}/evaluate`);
      const bidsData = await bidsRes.json();
      const winningBid = bidsData.bids?.find((b: any) => b.is_winning_bid === 1 || b.is_winning_bid === true);

      if (!winningBid) throw new Error("Winning bid not identified for this project.");

      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procurement_id: showContractModal.id,
          vendor_id: winningBid.vendor_id,
          contract_hash: contractHash,
          mayor_signature: mayorToken,
          vendor_signature: vendorToken,
          performance_bond: parseFloat(bondAmount),
          bond_hash: bondHash
        })
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error);

      alert('Contract Cryptographically Sealed! 15% Mobilization Tranche has been requested.');
      setShowContractModal(null);
      setContractFile(null);
      setBondFile(null);
      setMayorToken('');
      setVendorToken('');
      setBondAmount('');
      fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredProcurements = selectedDepartmentId
    ? procurements.filter(p => p.department_id === selectedDepartmentId)
    : procurements;

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Project & Procurement <span className="gradient-text">Pipelines</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            Track the strict 10-step active execution pipeline from Proposal-to-Contract completion. Bidding and evaluation rules enforce Ledger guarantees.
          </p>
        </div>
      </div>
      <div className="glass-panel p-6">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-outfit font-bold">Active Projects Pipeline</h2>
            <StatusBadge status={`${filteredProcurements.length} Active`} />
          </div>
          
          <div className="w-full sm:w-64">
            <Select
              label=""
              id="dept_filter"
              value={selectedDepartmentId}
              onChange={(e) => setSelectedDepartmentId(e.target.value)}
              options={[
                { value: '', label: '— All Departments —' },
                ...departments.map(d => ({ value: d.id, label: `${d.name}` }))
              ]}
            />
          </div>
        </div>

        <div className="space-y-8">
          {(() => {
            if (filteredProcurements.length === 0) {
              return (
                <div className="text-center py-12 text-secondary border border-dashed border-white/10 rounded-lg">
                  No active implementation projects found for this selection.
                </div>
              );
            }

            // Group by department ID (and we assume p.department_name is appended from the API)
            const grouped = filteredProcurements.reduce((acc: any, proc: any) => {
              const dept = proc.department_id || 'Unknown Department';
              if (!acc[dept]) acc[dept] = [];
              acc[dept].push(proc);
              return acc;
            }, {});

            return Object.entries(grouped).map(([deptId, procs]: [string, any]) => (
              <div key={deptId} className="space-y-4">
                <div className="border-b border-white/10 pb-2 mb-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-white/5 flex items-center justify-center">
                    <span className="font-outfit font-bold text-secondary text-xs">{deptId.slice(0, 3).toUpperCase()}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white/80">Department ID: <span className="text-white">{deptId.toUpperCase()}</span></h3>
                </div>

                {procs.map((proc: any) => (
                  <div key={proc.id} className="p-5 bg-black/40 border border-white/5 rounded-lg hover:border-white/20 transition-colors ml-4 sm:ml-8 border-l-2 border-l-accent-cyan/50">

                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-outfit font-semibold">{proc.title}</h3>
                        <p className="text-sm text-secondary mt-1">{proc.description}</p>
                      </div>
                      <StatusBadge status={proc.status} />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">

                      <div className="p-3 bg-white/5 rounded flex items-center gap-3">
                        <Wallet size={18} className="text-accent-cyan" />
                        <div>
                          <p className="text-[10px] text-secondary uppercase tracking-wider">ABC</p>
                          <p className="font-semibold text-sm">₱ {proc.abc.toLocaleString()}</p>
                        </div>
                      </div>

                      <div className="p-3 bg-white/5 rounded flex items-center gap-3">
                        <Gavel size={18} className="text-accent-purple" />
                        <div>
                          <p className="text-[10px] text-secondary uppercase tracking-wider">Bids Verified</p>
                          <p className="font-mono font-semibold text-sm">{proc.bid_count || 0}</p>
                        </div>
                      </div>

                      <div className="p-3 bg-white/5 rounded flex items-center gap-3">
                        <FileCheck2 size={18} className="text-accent-green" />
                        <div>
                          <p className="text-[10px] text-secondary uppercase tracking-wider">Docs Pinned</p>
                          <p className="font-semibold text-sm">Yes (Hashed)</p>
                        </div>
                      </div>

                      <div className="p-3 bg-white/5 rounded flex items-center gap-3">
                        <Clock size={18} className="text-accent-warning" />
                        <div>
                          <p className="text-[10px] text-secondary uppercase tracking-wider">Closing In</p>
                          <p className="font-mono text-sm text-accent-warning font-semibold">
                            {activeTimers[proc.id] || 'Calculating...'}
                          </p>
                        </div>
                      </div>

                    </div>

                    <div className="mt-6 pt-4 border-t border-white/5 flex justify-end gap-3">
                      <Button
                        variant="ghost"
                        className="text-xs"
                        onClick={() => window.location.href = `/ledger`}
                      >
                        View Ledger History
                      </Button>

                      {(proc.status === 'POSTED' || proc.status === 'BIDDING_OPEN') && activeTimers[proc.id] !== 'Evaluation Started' ? (
                        <Link href={`/public/procurements/${proc.id}/bid`}>
                          <Button variant="secondary" className="text-xs">
                            Submit Bid (Vendor Sim)
                          </Button>
                        </Link>
                      ) : null}

                      {((proc.status === 'POSTED' || proc.status === 'BIDDING_OPEN' || proc.status === 'BIDDING_CLOSED') && activeTimers[proc.id] === 'Evaluation Started') && (
                        <Button className="text-xs bg-accent-blue hover:bg-accent-blue/80 text-white" onClick={() => window.location.href = `/procurements/${proc.id}/evaluate`}>
                          Open Envelopes & Evaluate
                        </Button>
                      )}

                      {proc.status === 'EVALUATION' && (
                        <Button className="text-xs bg-accent-purple hover:bg-accent-purple/80 text-white" onClick={() => handleOpenAward(proc)}>
                          Award Contract
                        </Button>
                      )}

                      {proc.status === 'AWARDED' && (
                        <Button className="text-xs bg-accent-green hover:bg-accent-green/80 text-black" onClick={() => setShowContractModal(proc)}>
                          Sign Contract & Post Bond
                        </Button>
                      )}
                    </div>

                    {(proc.status === 'AWARDED' || proc.status === 'NTP_ISSUED') && (
                      <AwardResultsPanel procurementId={proc.id} />
                    )}
                  </div>
                ))}
              </div>
            ));
          })()}
        </div>
      </div>



      {/* End Modals */}

      {/* Award Contract Modal */}
      {
        showAwardModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="bg-[#0a0a0f] border border-white/10 rounded-xl w-full max-w-4xl shadow-2xl absolute top-[10vh] left-1/2 -translate-x-1/2 flex flex-col max-h-[80vh] mb-[10vh]">
              <div className="p-6 border-b border-white/10 flex justify-between items-start shrink-0">
                <div>
                  <h2 className="text-xl font-outfit font-bold relative z-10 flex items-center gap-2">
                    <Gavel className="text-accent-purple" size={24} /> Determine Highest Evaluated Bid
                  </h2>
                  <p className="text-xs text-secondary mt-1">Review finalized evaluation scores and issue the Notice of Award.</p>
                </div>
                <button onClick={() => setShowAwardModal(null)} className="text-secondary hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                {bidsToAward.length === 0 ? (
                  <div className="text-center py-12 text-secondary border border-dashed border-white/10 rounded-lg">
                    No bids were evaluated.
                  </div>
                ) : (
                  bidsToAward.map((bid, idx) => {
                    const combinedScore = (bid.technical_score || 0) + (bid.financial_score || 0);
                    const isTopRank = idx === 0;

                    return (
                      <div key={bid.id} className={`p-5 border rounded-lg flex items-center justify-between ${isTopRank ? 'bg-accent-purple/10 border-accent-purple/30' : 'bg-black/40 border-white/5'}`}>
                        <div>
                          <div className="flex items-center gap-2">
                            {isTopRank && <div className="bg-accent-purple text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Top Rank</div>}
                            <h4 className={`font-outfit font-bold ${isTopRank ? 'text-white' : 'text-gray-300'}`}>{bid.company_name}</h4>
                          </div>
                          <p className="text-xs text-secondary mt-2">
                            <span className="text-muted">Tech Score:</span> <span className="text-white mr-3">{bid.technical_score || 0}</span>
                            <span className="text-muted">Fin Score:</span> <span className="text-white">{bid.financial_score || 0}</span>
                          </p>
                        </div>

                        <div className="text-right flex items-center gap-6">
                          <div>
                            <p className="text-[10px] uppercase text-muted mb-1">Combined Output</p>
                            <p className={`font-mono text-xl ${isTopRank ? 'text-accent-purple font-bold' : 'text-secondary'}`}>{combinedScore.toFixed(1)} / 200</p>
                          </div>
                          <Button
                            onClick={() => submitAward(bid.id)}
                            className={isTopRank ? "bg-accent-purple hover:bg-accent-purple/80 text-white" : ""}
                            variant={isTopRank ? "primary" : "secondary"}
                            isLoading={isSubmitting}
                          >
                            Award To Vendor
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )
      }

      {/* Sign Contract & Post Bond Modal */}
      {
        showContractModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
            <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-6 w-full max-w-lg shadow-2xl absolute top-[10vh] left-1/2 -translate-x-1/2 mb-[10vh]">
              <button onClick={() => setShowContractModal(null)} className="absolute top-4 right-4 text-secondary hover:text-white transition-colors">
                <X size={20} />
              </button>
              <h2 className="text-xl font-outfit font-bold mb-4">Execute Cryptographic Contract</h2>
              <p className="text-xs text-secondary mb-6 leading-relaxed">
                To officially execute the award and authorize the 15% Mobilization Tranche, attach the hashed Performance Bond and require both the LGU Executive and Vendor to jointly sign this block.
              </p>
              <form onSubmit={submitContractSigning} className="space-y-5">

                <div className="space-y-4">
                  <div className="flex flex-col gap-2 border border-white/10 p-3 rounded bg-black/40">
                    <span className="text-xs text-secondary font-medium uppercase tracking-wider">Physical Contract PDF</span>
                    <input type="file" accept=".pdf" onChange={(e) => setContractFile(e.target.files?.[0] || null)} required className="text-xs text-secondary file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:bg-white/5 file:text-white hover:file:bg-white/10" />
                  </div>

                  <div className="flex flex-col gap-2 border border-accent-cyan/20 p-3 rounded bg-accent-cyan/5">
                    <span className="text-xs text-accent-cyan font-medium uppercase tracking-wider">Performance Bond Attachment</span>
                    <input type="file" accept=".pdf" onChange={(e) => setBondFile(e.target.files?.[0] || null)} required className="text-xs text-secondary file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:bg-accent-cyan/20 file:text-white hover:file:bg-accent-cyan/30" />
                    <Input type="number" min="1" step="0.01" placeholder="Bond Value (₱)" value={bondAmount} onChange={(e) => setBondAmount(e.target.value)} required />
                  </div>
                </div>

                <div className="p-4 bg-black/40 rounded border border-white/5 space-y-4">
                  <h3 className="text-sm font-semibold text-accent-green mb-2">Dual-Signature Enforcement</h3>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase text-secondary">LGU Mayor Private Key</label>
                    <Input type="password" placeholder="Enter Executive Token..." value={mayorToken} onChange={(e) => setMayorToken(e.target.value)} required />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase text-secondary">Winning Vendor Private Key</label>
                    <Input type="password" placeholder="Enter Vendor Token..." value={vendorToken} onChange={(e) => setVendorToken(e.target.value)} required />
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <Button variant="ghost" type="button" onClick={() => setShowContractModal(null)} className="flex-1">Cancel</Button>
                  <Button variant="primary" type="submit" className="flex-1" isLoading={isSubmitting}>Seal Contract on Ledger</Button>
                </div>
              </form>
            </div>
          </div>
        )
      }
    </div >
  );
}
// Temporary icon to avoid linter issue if Lucide icon missing
const Wallet = ({ size, className }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" /></svg>
);
