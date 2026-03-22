'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Building2, FileText, CheckCircle2, Factory, 
  UploadCloud, AlertCircle, Coins, Gavel, Timer, ChevronDown, ChevronUp, ShieldCheck
} from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';

export default function VendorPortal() {
  const router = useRouter();
  const { user } = useAuth();

  // Admins can pick any vendor; the VENDOR role is locked to their own account
  const isVendorRole = user?.role === 'VENDOR';
  const lockedVendorId = user?.vendor_id;

  const [allVendors, setAllVendors] = useState<any[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');
  const [contracts, setContracts] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [vendorLookupFailed, setVendorLookupFailed] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<'contracts' | 'bidding'>('contracts');

  // Bidding state
  const [openProcs, setOpenProcs] = useState<any[]>([]);
  const [biddingLoading, setBiddingLoading] = useState(false);
  const [expandedProc, setExpandedProc] = useState<string | null>(null);
  const [bidAmounts, setBidAmounts] = useState<Record<string, string>>({});
  const [bidKey, setBidKey] = useState<Record<string, string>>({});
  const [bidTechFile, setBidTechFile] = useState<Record<string, File | null>>({});
  const [bidFinFile, setBidFinFile] = useState<Record<string, File | null>>({});
  const [bidSubmitting, setBidSubmitting] = useState<string | null>(null);
  const [bidResults, setBidResults] = useState<Record<string, { success?: boolean; error?: string }>>({});
  const [procTimers, setProcTimers] = useState<Record<string, string>>({}); 

  useEffect(() => {
    if (isVendorRole) {
      if (lockedVendorId) {
        // vendor_id already in session (new login)
        setSelectedVendorId(lockedVendorId);
        setIsLoading(false);
      } else {
        // Old session without vendor_id — look up by user.id
        fetch(`/api/vendors?user_id=${user?.id}`)
          .then(res => res.json())
          .then(data => {
            const match = (data.vendors || []).find((v: any) => v.user_id === user?.id);
            if (match) {
              setSelectedVendorId(match.id);
            } else {
              setVendorLookupFailed(true);
            }
            setIsLoading(false);
          })
          .catch(() => { setVendorLookupFailed(true); setIsLoading(false); });
      }
    } else {
      // Admin: load all vendors for the picker grid
      fetch('/api/vendors')
        .then(res => res.json())
        .then(data => {
          setAllVendors(data.vendors || []);
          setIsLoading(false);
        });
    }
  }, [isVendorRole, lockedVendorId, user?.id]);

  useEffect(() => {
    if (!selectedVendorId) {
      setContracts([]);
      setFunds([]);
      return;
    }
    fetch(`/api/vendors/${selectedVendorId}/contracts`)
      .then(res => res.json())
      .then(data => {
        setContracts(data.contracts || []);
        setFunds(data.funds || []);
      });
  }, [selectedVendorId]);

  const openRequestModal = (contract: any) => {
    localStorage.setItem('vendor_id', selectedVendorId);
    router.push(`/vendor-portal/request/${contract.id}`);
  };

  // Load open procurements for the bidding tab
  const loadBidding = useCallback(() => {
    setBiddingLoading(true);
    fetch('/api/procurements')
      .then(r => r.json())
      .then(data => {
        const open = (data.procurements || []).filter(
          (p: any) => p.status === 'BIDDING_OPEN' || p.status === 'POSTED'
        );
        setOpenProcs(open);
      })
      .catch(console.error)
      .finally(() => setBiddingLoading(false));
  }, []);

  useEffect(() => { if (activeTab === 'bidding') loadBidding(); }, [activeTab, loadBidding]);

  // Countdown timers for bidding deadlines
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const updated: Record<string, string> = {};
      openProcs.forEach(p => {
        if (!p.timeline_end) { updated[p.id] = 'No Deadline'; return; }
        const end = new Date(p.timeline_end.endsWith('Z') ? p.timeline_end : `${p.timeline_end}Z`).getTime();
        const diff = end - now;
        if (diff <= 0) { updated[p.id] = 'Closed'; return; }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        updated[p.id] = d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`;
      });
      setProcTimers(updated);
    }, 1000);
    return () => clearInterval(interval);
  }, [openProcs]);

  const generateFileHash = async (file: File): Promise<string> => {
    const buf = await file.arrayBuffer();
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const submitBid = async (procId: string) => {
    if (!selectedVendorId) return;
    const amount = parseFloat(bidAmounts[procId] || '0');
    const privateKey = bidKey[procId] || '';
    const techFile = bidTechFile[procId];
    const finFile = bidFinFile[procId];
    if (!amount || amount <= 0) { setBidResults(r => ({ ...r, [procId]: { error: 'Enter a valid bid amount.' } })); return; }
    if (!privateKey.trim()) { setBidResults(r => ({ ...r, [procId]: { error: 'Your private key is required to seal the bid.' } })); return; }
    if (!techFile || !finFile) { setBidResults(r => ({ ...r, [procId]: { error: 'Both Technical and Financial documents are required.' } })); return; }
    setBidSubmitting(procId);
    setBidResults(r => ({ ...r, [procId]: {} }));
    try {
      const technicalHash = await generateFileHash(techFile);
      const financialHash = await generateFileHash(finFile);

      // Upload Technical Document
      const techData = new FormData();
      techData.append('file', techFile);
      techData.append('hash', technicalHash);
      const techRes = await fetch('/api/upload', { method: 'POST', body: techData });
      if (!techRes.ok) throw new Error('Technical document upload failed');

      // Upload Financial Document
      const finData = new FormData();
      finData.append('file', finFile);
      finData.append('hash', financialHash);
      const finRes = await fetch('/api/upload', { method: 'POST', body: finData });
      if (!finRes.ok) throw new Error('Financial document upload failed');

      const res = await fetch('/api/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procurement_id: procId,
          vendor_id: selectedVendorId,
          amount,
          technical_proposal_hash: technicalHash,
          financial_proposal_hash: financialHash,
          actor_id: selectedVendorId,
          vendor_private_key: privateKey,
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bid submission failed.');
      setBidResults(r => ({ ...r, [procId]: { success: true } }));
      setExpandedProc(null);
    } catch (err: any) {
      setBidResults(r => ({ ...r, [procId]: { error: err.message } }));
    } finally {
      setBidSubmitting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Dynamic Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-20 left-10 w-96 h-96 bg-accent-purple/10 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-20 right-10 w-[500px] h-[500px] bg-accent-blue/10 rounded-full blur-[120px]"></div>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto pt-16 px-6">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16 border-b border-white/10 pb-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-accent-purple/20 border border-accent-purple/50 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.3)]">
                <Factory size={24} className="text-accent-purple" />
              </div>
              <div>
                <h1 className="text-4xl font-outfit font-bold tracking-tight">Contractor Portal</h1>
                <p className="text-secondary mt-1">Manage Active Infrastructure Contracts &amp; Dispersals</p>
              </div>
            </div>
            {/* Tab switcher — only for vendors (admins stay on contracts view) */}
            {isVendorRole && selectedVendorId && (
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setActiveTab('contracts')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'contracts' ? 'bg-accent-purple/20 text-accent-purple border border-accent-purple/30' : 'text-secondary hover:bg-white/5'
                  }`}
                >
                  <FileText size={15} /> My Contracts
                </button>
                <button
                  onClick={() => setActiveTab('bidding')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'bidding' ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/30' : 'text-secondary hover:bg-white/5'
                  }`}
                >
                  <Gavel size={15} /> Live Bidding
                </button>
              </div>
               )}
          </div>

          {/* Vendor: show identity badge. Admin: show vendor picker */}
          {isVendorRole ? (
            <div className="flex items-center gap-3 bg-accent-purple/10 border border-accent-purple/20 rounded-xl px-5 py-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center font-bold text-white text-sm shrink-0">
                {user?.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{user?.name}</p>
                <p className="text-[10px] text-accent-purple uppercase tracking-wider">Verified Contractor</p>
              </div>
            </div>
          ) : (
            <div className="w-full md:w-80">
              <p className="text-[10px] uppercase tracking-wider text-secondary mb-2 font-semibold">Admin: View as Vendor</p>
              <select
                className="w-full bg-[#111116] border border-white/10 rounded-lg p-3 text-sm text-white focus:border-accent-purple focus:ring-1 focus:ring-accent-purple outline-none"
                value={selectedVendorId}
                onChange={(e) => setSelectedVendorId(e.target.value)}
              >
                <option value="">-- Select a Vendor --</option>
                {allVendors.map((v: any) => (
                  <option key={v.id} value={v.id}>{v.company_name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Dashboard Content */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-12 h-12 rounded-full border-2 border-accent-purple/30 border-t-accent-purple animate-spin" />
            <p className="text-secondary text-sm">Fetching your active contracts...</p>
          </div>
        ) : vendorLookupFailed ? (
          <div className="text-center py-20 glass-panel max-w-lg mx-auto rounded-3xl border border-amber-500/20">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto mb-5">
              <AlertCircle size={28} className="text-amber-400" />
            </div>
            <h3 className="text-xl font-bold font-outfit text-white mb-2">Session Outdated</h3>
            <p className="text-secondary text-sm px-8 mb-6">
              We could not locate your vendor profile from your current session.
              Please sign out and log back in to refresh your access.
            </p>
            <button
              onClick={() => { localStorage.removeItem('egovchain_user'); window.location.href = '/login'; }}
              className="px-6 py-3 bg-accent-purple/10 border border-accent-purple/30 text-accent-purple rounded-xl text-sm font-medium hover:bg-accent-purple/20 transition-colors"
            >
              Sign Out &amp; Re-Login
            </button>
          </div>
        ) : !selectedVendorId ? (
          isVendorRole ? (
            // Vendor role but no vendor_id in session — shouldn't normally happen
            <div className="text-center py-20 glass-panel max-w-2xl mx-auto rounded-3xl border border-white/10">
              <Building2 size={64} className="mx-auto text-white/20 mb-6" />
              <h3 className="text-xl font-bold font-outfit text-white mb-2">Loading your contracts...</h3>
            </div>
          ) : (
            // Admin: show clickable vendor grid
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-outfit font-semibold text-white/70">
                  Select a contractor to view their portal
                </h2>
                <span className="text-xs text-muted font-mono">{allVendors.length} registered</span>
              </div>
              {allVendors.length === 0 ? (
                <div className="text-center py-16 text-muted border border-dashed border-white/10 rounded-2xl">
                  <Building2 size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No vendors registered yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {allVendors.map((v: any) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVendorId(v.id)}
                      className="group text-left bg-[#111116] border border-white/10 hover:border-accent-purple/50 rounded-xl p-5 transition-all hover:bg-white/5 hover:shadow-[0_0_20px_rgba(168,85,247,0.1)]"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-accent-purple/10 border border-accent-purple/20 flex items-center justify-center font-bold text-accent-purple text-sm">
                          {v.company_name.substring(0, 2).toUpperCase()}
                        </div>
                        <span className={`text-[10px] px-2 py-1 rounded-full font-semibold border ${
                          v.is_approved
                            ? 'bg-accent-green/10 border-accent-green/30 text-accent-green'
                            : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                        }`}>
                          {v.is_approved ? 'VERIFIED' : 'PENDING'}
                        </span>
                      </div>
                      <h3 className="font-semibold text-sm text-white leading-tight mb-1 group-hover:text-accent-purple transition-colors">
                        {v.company_name}
                      </h3>
                      <p className="text-xs text-secondary">{v.vendor_type || 'Supplier'}</p>
                      <p className="text-[10px] font-mono text-muted mt-2">{v.registration_number}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )

        ) : contracts.length === 0 ? (
          <div className="text-center py-20 text-muted">
            <AlertCircle size={48} className="mx-auto mb-4 opacity-50" />
            <p>You currently do not hold any active awarded contracts.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <h2 className="text-xl font-outfit font-bold mb-6 flex items-center gap-2">
              <FileText size={20} className="text-accent-cyan" /> My Active Operations
            </h2>

            {contracts.map(contract => {
              const contractFunds = funds.filter(f => f.procurement_id === contract.id);
              
              // Determine logic for next available tranche
              const hasMobilization = contractFunds.some(f => f.tranche_type === 'MOBILIZATION');
              const progressTranches = contractFunds.filter(f => f.tranche_type === 'MILESTONE').length;
              const hasCompletion = contractFunds.some(f => f.tranche_type === 'COMPLETION');

              const hasRetentionRelease = contractFunds.some(f => f.tranche_type === 'RETENTION_RELEASE');

              const isComplete = hasCompletion && contractFunds.find(f => f.tranche_type === 'COMPLETION')?.status === 'RELEASED';
              
              const canRequestMain = !hasCompletion; 
              const canRequestRetention = isComplete && !hasRetentionRelease;
              const canRequest = canRequestMain || canRequestRetention;

              return (
                <div key={contract.id} className="glass-card overflow-hidden">
                  <div className="bg-white/5 px-6 py-5 border-b border-white/10 flex flex-wrap md:flex-nowrap justify-between items-center gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className="px-2 py-1 bg-accent-purple/20 text-accent-purple text-[10px] font-bold uppercase tracking-wider rounded border border-accent-purple/30">
                          {contract.status === 'NTP_ISSUED' ? 'Executing' : contract.status}
                        </span>
                        <span className="font-mono text-xs text-muted">Ref: {contract.id.substring(0,8)}...</span>
                      </div>
                      <h3 className="text-xl font-outfit font-bold">{contract.title}</h3>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-secondary mb-1">Contract Valuation</p>
                      <p className="text-2xl font-mono font-bold text-accent-green">₱ {contract.winning_amount.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="p-6">
                    <h4 className="text-xs uppercase tracking-wider font-semibold text-secondary mb-4 flex items-center gap-2">
                      <Coins size={14} /> Dispersal Ledger
                    </h4>

                    {contractFunds.length === 0 ? (
                      <p className="text-sm text-muted italic">No funds dispersed yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {contractFunds.sort((a,b) => b.tranche_number - a.tranche_number).map(f => (
                          <div key={f.id} className="flex justify-between items-center p-4 bg-black/40 border border-white/5 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-4">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center 
                                ${f.status === 'RELEASED' ? 'bg-accent-green/20 text-accent-green' : 'bg-accent-blue/20 text-accent-blue'}`}>
                                {f.status === 'RELEASED' ? <CheckCircle2 size={16} /> : <div className="w-2 h-2 rounded-full bg-accent-blue animate-pulse" />}
                              </div>
                              <div>
                                <p className="font-bold text-sm">
                                  {f.tranche_type === 'MOBILIZATION' ? '15% Mobilization Transfer' : 
                                   f.tranche_type === 'COMPLETION' ? '35% Final Payment' : 
                                   f.tranche_type === 'RETENTION_RELEASE' ? '10% Retention Security Release' : 'Progress Payment Request'}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <span className="text-xs text-muted font-mono">Status: {f.status.replace(/_/g, ' ')}</span>
                                  {f.released_at ? (
                                    <span className="text-[10px] bg-accent-green/10 border border-accent-green/20 text-accent-green px-1.5 py-0.5 rounded shadow-[0_0_8px_rgba(20,241,149,0.15)]">Disbursed: {new Date(f.released_at).toLocaleDateString()}</span>
                                  ) : (
                                    <span className="text-[10px] bg-white/5 border border-white/10 px-1.5 py-0.5 rounded text-white/60">Requested: {new Date(f.created_at).toLocaleDateString()}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-right flex flex-col items-end justify-center">
                              {f.retention_amount > 0 && (
                                <p className="text-[10px] text-accent-red/80 font-mono mb-0.5">
                                  <span className="opacity-70">Retention:</span> <span>- ₱ {f.retention_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </p>
                              )}
                              {f.tax_deduction > 0 && (
                                <p className="text-[10px] text-accent-red/80 font-mono mb-2">
                                  <span className="opacity-70">Withholding Tax:</span> <span>- ₱ {f.tax_deduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </p>
                              )}
                              <div>
                                {f.status === 'RELEASED' && (f.retention_amount > 0 || f.tax_deduction > 0) && (
                                  <p className="text-[10px] uppercase tracking-wider text-muted mb-0.5">Final Disbursed Amount</p>
                                )}
                                <p className="text-lg font-bold font-mono text-white leading-none">
                                  ₱ {(f.status === 'RELEASED' 
                                      ? (f.net_release_amount || (f.requested_amount - (f.retention_amount || 0) - (f.tax_deduction || 0))) 
                                      : f.requested_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {canRequest && (
                      <div className="mt-8 flex justify-end">
                        <Button onClick={() => openRequestModal(contract)} className="bg-accent-blue hover:bg-opacity-80 text-white">
                          <UploadCloud size={16} className="mr-2" /> Request Payment Tranche
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── BIDDING TAB ─────────────────────────────────────── */}
        {activeTab === 'bidding' && isVendorRole && selectedVendorId && (
          <div className="space-y-6 pb-16">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-outfit font-bold flex items-center gap-2">
                <Gavel size={20} className="text-accent-cyan" /> Open Procurements
              </h2>
              <button onClick={loadBidding} className="text-xs text-muted hover:text-white transition-colors">↻ Refresh</button>
            </div>

            {biddingLoading ? (
              <div className="flex items-center justify-center py-20 gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-accent-cyan/30 border-t-accent-cyan animate-spin" />
                <p className="text-secondary text-sm">Loading open tenders...</p>
              </div>
            ) : openProcs.length === 0 ? (
              <div className="text-center py-20 glass-panel rounded-3xl border border-white/10">
                <Gavel size={48} className="mx-auto text-white/20 mb-4" />
                <p className="text-secondary">No open procurements at this time.</p>
                <p className="text-muted text-xs mt-1">Check back when new tenders are posted.</p>
              </div>
            ) : (
              openProcs.map(proc => {
                const isExpanded = expandedProc === proc.id;
                const result = bidResults[proc.id];
                const isSubmitting = bidSubmitting === proc.id;
                const timer = procTimers[proc.id] || 'Calculating...';
                const isClosed = timer === 'Closed';

                return (
                  <div key={proc.id} className="glass-card overflow-hidden">
                    {/* Procurement Header */}
                    <div className="px-6 py-5 border-b border-white/10 flex flex-wrap md:flex-nowrap justify-between items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                            isClosed ? 'bg-accent-danger/10 text-accent-danger border-accent-danger/30' : 'bg-accent-cyan/10 text-accent-cyan border-accent-cyan/30'
                          }`}>{isClosed ? 'Closed' : 'Open Bidding'}</span>
                          <span className="font-mono text-xs text-muted">Ref: {proc.id.substring(0, 8)}...</span>
                        </div>
                        <h3 className="text-xl font-outfit font-bold">{proc.title}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-secondary mb-0.5">Approved Budget (ABC)</p>
                        <p className="text-2xl font-mono font-bold text-accent-cyan">₱ {proc.abc.toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Timer + Bid Result */}
                    <div className="px-6 py-3 bg-white/3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Timer size={14} className={isClosed ? 'text-accent-danger' : 'text-accent-warning'} />
                        <span className={`font-mono font-semibold ${ isClosed ? 'text-accent-danger' : 'text-accent-warning'}`}>{timer}</span>
                        <span className="text-muted text-xs">remaining</span>
                      </div>
                      {result?.success && (
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-accent-green bg-accent-green/10 border border-accent-green/30 px-3 py-1.5 rounded-full">
                          <ShieldCheck size={13} /> Sealed Bid Submitted
                        </span>
                      )}
                      {result?.error && (
                        <span className="text-xs text-accent-danger bg-accent-danger/10 border border-accent-danger/30 px-3 py-1.5 rounded-full">
                          {result.error}
                        </span>
                      )}
                      {!isClosed && !result?.success && (
                        <button
                          onClick={() => setExpandedProc(isExpanded ? null : proc.id)}
                          className="flex items-center gap-1.5 text-xs font-medium text-accent-cyan hover:text-white transition-colors"
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isExpanded ? 'Cancel' : 'Submit Bid'}
                        </button>
                      )}
                    </div>

                    {/* Bid Form — matching public portal layout */}
                    {isExpanded && !isClosed && (
                      <div className="border-t border-white/10 bg-black/20">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">

                          {/* Left: Project Info + Rules */}
                          <div className="lg:col-span-5 p-6 border-b lg:border-b-0 lg:border-r border-white/10 space-y-4">
                            <h4 className="text-base font-outfit font-bold">{proc.title}</h4>
                            <div className="p-4 bg-accent-blue/10 border border-accent-blue/20 rounded-lg">
                              <p className="text-[10px] font-semibold text-accent-blue uppercase tracking-wider mb-1">Approved Budget (ABC)</p>
                              <p className="font-mono text-xl text-white font-bold">₱ {proc.abc.toLocaleString()}</p>
                              {proc.funding_source && <div className="text-xs text-secondary mt-1 truncate">{proc.funding_source}</div>}
                            </div>
                            <div className="bg-black/30 p-4 rounded border border-white/10">
                              <h5 className="font-semibold text-xs mb-3 text-muted uppercase tracking-wider">Immutable Rules of Engagement</h5>
                              <ul className="space-y-2 text-xs text-secondary list-disc pl-4 marker:text-accent-cyan">
                                <li>Any bid exceeding the ABC will trigger an automated rejection.</li>
                                <li>Documents are SHA-256 hashed locally — your files stay private.</li>
                                <li>Submissions cannot be altered once executed — hash modification invalidates the bid.</li>
                                <li>Your Private Key acts as a non-repudiable legal signature. Do not expose it.</li>
                              </ul>
                            </div>
                          </div>

                          {/* Right: Bid Form */}
                          <div className="lg:col-span-7 p-6 space-y-5">

                            {/* Vendor Identity — pre-selected and locked */}
                            <div>
                              <label className="block text-[11px] font-medium text-secondary mb-2 uppercase tracking-wider">Authorized Bidding Identity</label>
                              <select
                                className="w-full bg-black/40 border border-white/10 rounded-lg p-3.5 text-white text-sm opacity-80 cursor-not-allowed"
                                value={selectedVendorId}
                                disabled
                              >
                                <option value={selectedVendorId}>{user?.name} (Verified Contractor)</option>
                              </select>
                            </div>

                            {/* Private Key */}
                            <div>
                              <label className="block text-[11px] font-medium text-secondary mb-2 uppercase tracking-wider flex items-center justify-between">
                                <span>Cryptographic Key Authority</span>
                                <ShieldCheck size={13} className="text-accent-cyan" />
                              </label>
                              <textarea
                                className="w-full px-4 py-3 bg-black/60 border border-white/10 rounded-lg text-xs font-mono text-accent-purple transition-all focus:outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/20 placeholder-gray-600 custom-scrollbar shadow-inner"
                                rows={4}
                                placeholder={`-----BEGIN PRIVATE KEY-----
...
-----END PRIVATE KEY-----`}
                                value={bidKey[proc.id] || ''}
                                onChange={e => setBidKey(a => ({ ...a, [proc.id]: e.target.value }))}
                                required
                              />
                            </div>

                            {/* Bid Amount */}
                            <div>
                              <label className="block text-[11px] font-medium text-secondary mb-2 uppercase tracking-wider">Financial Actuation (₱)</label>
                              <Input
                                id={`bid-amount-${proc.id}`}
                                className="text-lg py-6 bg-black/40 border-white/10 font-mono tracking-widest placeholder:text-muted placeholder:font-sans placeholder:tracking-normal w-full"
                                type="number"
                                min="1"
                                step="0.01"
                                placeholder="e.g. 14500000"
                                value={bidAmounts[proc.id] || ''}
                                onChange={e => setBidAmounts(a => ({ ...a, [proc.id]: e.target.value }))}
                                required
                              />
                            </div>

                            {/* File Uploads */}
                            <div className="space-y-3">
                              <label className="block text-[11px] font-medium text-secondary uppercase tracking-wider">Mandatory Digital Evidence</label>

                              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/10 p-4 rounded-lg bg-black/40 hover:bg-white/5 hover:border-accent-cyan/40 transition-all border-dashed">
                                <div>
                                  <span className="text-sm text-white font-medium flex items-center gap-2">
                                    <FileText size={15} className="text-accent-cyan" /> Technical Blueprint
                                  </span>
                                  <p className="text-[10px] text-muted mt-0.5">Architecture, BOMs, methodology, execution plan.</p>
                                </div>
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx"
                                  onChange={e => setBidTechFile(a => ({ ...a, [proc.id]: e.target.files?.[0] || null }))}
                                  required
                                  className="text-[11px] text-secondary file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-[11px] file:uppercase file:tracking-wider file:font-semibold file:bg-white/10 file:text-white file:cursor-pointer hover:file:bg-accent-cyan/20 hover:file:text-accent-cyan transition-all w-full md:w-auto"
                                />
                              </div>

                              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/10 p-4 rounded-lg bg-black/40 hover:bg-white/5 hover:border-accent-green/40 transition-all border-dashed">
                                <div>
                                  <span className="text-sm text-white font-medium flex items-center gap-2">
                                    <FileText size={15} className="text-accent-green" /> Financial Blueprint
                                  </span>
                                  <p className="text-[10px] text-muted mt-0.5">Line-item budgeting, tranches, bonds, markup.</p>
                                </div>
                                <input
                                  type="file"
                                  accept=".pdf,.xls,.xlsx"
                                  onChange={e => setBidFinFile(a => ({ ...a, [proc.id]: e.target.files?.[0] || null }))}
                                  required
                                  className="text-[11px] text-secondary file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-[11px] file:uppercase file:tracking-wider file:font-semibold file:bg-white/10 file:text-white file:cursor-pointer hover:file:bg-accent-green/20 hover:file:text-accent-green transition-all w-full md:w-auto"
                                />
                              </div>
                            </div>

                            {/* Submit */}
                            <div className="pt-4 border-t border-white/10">
                              <Button
                                onClick={() => submitBid(proc.id)}
                                isLoading={isSubmitting}
                                className="w-full text-base py-5 bg-accent-blue hover:bg-accent-blue/80 text-white font-bold shadow-[0_0_20px_rgba(59,130,246,0.3)] gap-2"
                              >
                                <CheckCircle2 size={18} /> Sign &amp; Broadcast to Matrix
                              </Button>
                            </div>

                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

      </div>
    </div>
  );
}
