'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, Globe, ShieldCheck, MapPin, Upload, FileCheck2, Lock, Wallet, LayoutDashboard, Users, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button, Input, StatusBadge } from '@/components/ui';
import { AwardResultsPanel } from '@/components/AwardResultsPanel';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';

export default function PublicPortal() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [procurements, setProcurements] = useState<any[]>([]);
  const [prs, setPrs] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [budgetVotesMap, setBudgetVotesMap] = useState<Record<string, any[]>>({});
  const [executives, setExecutives] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [lguProfile, setLguProfile] = useState<any>(null);

  const [voteModalOpen, setVoteModalOpen] = useState(false);
  const [selectedBudgetForVotes, setSelectedBudgetForVotes] = useState<any>(null);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);



  // Bidding Timer Display State
  const [activeTimers, setActiveTimers] = useState<Record<string, string>>({});

  useEffect(() => {
    Promise.all([
      fetch('/api/procurements').then(res => res.json()),
      fetch('/api/vendors').then(res => res.json()),
      fetch('/api/departments').then(res => res.json()),
      fetch('/api/purchase-requests').then(res => res.json()),
      fetch('/api/budgets').then(res => res.json()),
      fetch('/api/executives').then(res => res.json()),
      fetch('/api/funds').then(res => res.json()),
      fetch('/api/lgus').then(res => res.json())
    ])
      .then(async ([procData, vendorData, deptData, prData, budgetData, execData, fundsData, lguData]) => {
        setProcurements(procData.procurements || []);
        setVendors((vendorData.vendors || []).filter((v: any) => v.is_approved));
        setDepartments(deptData.departments || []);
        setPrs(prData.purchase_requests || []);

        const fetchedBudgets = budgetData.budgets || [];
        setBudgets(fetchedBudgets);
        setExecutives(execData.executives || []);
        setFunds(fundsData.funds || []);
        setLguProfile(lguData.lgus?.[0] || null);

        const votesMap: Record<string, any[]> = {};
        for (const b of fetchedBudgets) {
          try {
            const vRes = await fetch(`/api/budgets/${b.id}/votes`);
            if (vRes.ok) {
              const vData = await vRes.json();
              votesMap[b.id] = vData.votes || [];
            }
          } catch (e) { }
        }
        setBudgetVotesMap(votesMap);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  // Countdown calculations
  useEffect(() => {
    const interval = setInterval(() => {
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

        // Normalize timezone offsets from Database String to client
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



  const handleOpenVotes = (budget: any) => {
    setSelectedBudgetForVotes(budget);
    setVoteModalOpen(true);
  };

  const handleCloseVotes = () => {
    setVoteModalOpen(false);
    setSelectedBudgetForVotes(null);
  };



  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto py-12">

      {/* Public Header */}
      <div className="text-center space-y-4 mb-12 relative">
        <div className="absolute top-0 right-0">
          {!user ? (
            <Link href="/login">
              <Button variant="ghost" className="flex items-center gap-2 border border-accent-cyan/30 hover:bg-accent-cyan/10">
                <Lock size={16} /> LGU Admin Login
              </Button>
            </Link>
          ) : (
            <Link href="/">
              <Button variant="ghost" className="flex items-center gap-2 border border-accent-cyan/30 hover:bg-accent-cyan/10">
                <LayoutDashboard size={16} /> Dashboard
              </Button>
            </Link>
          )}
        </div>
        <div className="flex justify-center mb-6 pt-4">
          <div className="w-20 h-20 rounded-full bg-accent-cyan/10 border border-accent-cyan flex flex-col items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.3)]">
            <ShieldCheck size={36} className="text-accent-cyan" />
          </div>
        </div>
        <h1 className="text-5xl font-outfit font-extrabold tracking-tight">
          {lguProfile?.name || 'Local Government'}<br /><span className="gradient-text">Transparency Portal</span>
        </h1>
        <p className="text-secondary text-lg max-w-2xl mx-auto">
          Access an unforgeable, cryptographically secured view of local government budgets, procurements, and funds distribution.
        </p>
      </div>

      {/* Global Search & Filters */}
      <div className="flex flex-col md:flex-row gap-4 max-w-5xl mx-auto mb-12 relative z-20">
        <div className="glass-panel p-2 flex gap-2 flex-1">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
            <input
              type="text"
              placeholder="Search by exact Project Hash or Keywords..."
              className="w-full bg-transparent border-none text-white py-3 pl-10 pr-4 focus:outline-none placeholder:text-muted"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button className="px-8">Search</Button>
        </div>

        <div className="glass-panel p-2 min-w-[300px]">
          <select
            className="w-full h-full min-h-[48px] bg-transparent border-none text-white px-4 focus:outline-none cursor-pointer"
            value={selectedDepartmentId}
            onChange={(e) => setSelectedDepartmentId(e.target.value)}
          >
            <option value="">— All Departments —</option>
            {departments
              .map(dept => (
                <option key={dept.id} value={dept.id} className="text-black bg-white">{dept.name}</option>
              ))}
          </select>
        </div>
      </div>

      {/* Structured LGU Project Pipeline */}
      {isLoading ? (
        <div className="text-center py-12 text-muted">Loading live decentralized ledger data...</div>
      ) : (
        <div className="space-y-12">
          {departments
            .filter(d => selectedDepartmentId ? d.id === selectedDepartmentId : true)
            .map(dept => {
              const q = searchQuery.toLowerCase();
              const matchFn = (item: any) => {
                if (!q) return true;
                if (item.title && item.title.toLowerCase().includes(q)) return true;
                if (item.purpose && item.purpose.toLowerCase().includes(q)) return true;
                if (item.id && item.id.toLowerCase().includes(q)) return true;
                if (item.fiscal_year && item.fiscal_year.toString().includes(q)) return true;
                if (item.tranche_type && item.tranche_type.toLowerCase().includes(q)) return true;
                return false;
              };

              // Filter records belonging to this specific department AND matching the search query
              const deptPrs = prs.filter(pr => pr.department_id === dept.id && matchFn(pr));
              const deptProcs = procurements.filter(proc => proc.department_id === dept.id && matchFn(proc));
              const deptBudgets = budgets.filter(b => b.department_id === dept.id && matchFn(b));
              const deptFunds = funds.filter(f => {
                const p = procurements.find(proc => proc.id === f.procurement_id);
                return p?.department_id === dept.id && (matchFn(f) || (p && matchFn(p)));
              });

              // Skip rendering this department group entirely if they have NO activity and NO budget
              if (deptPrs.length === 0 && deptProcs.length === 0 && deptBudgets.length === 0 && deptFunds.length === 0) return null;

              const totalBudget = deptBudgets.reduce((sum, b) => sum + b.total_amount, 0);
              const utilizedBudget = deptFunds
                .filter(f => f.status === 'RELEASED')
                .reduce((sum, f) => sum + (f.net_release_amount || f.requested_amount || 0), 0);
              const availableBudget = totalBudget - utilizedBudget;

              return (
                <div key={dept.id} className="border border-white/10 rounded-xl overflow-hidden glass-panel">
                  <div className="bg-white/5 px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <h2 className="text-xl font-outfit font-bold flex items-center gap-2">
                      <MapPin size={18} className="text-accent-cyan" /> {dept.name}
                    </h2>
                    <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-1 bg-white/10 rounded text-secondary">
                      {dept.jurisdiction} JURISDICTION
                    </span>
                  </div>

                  {/* Budget Appropriation Context */}
                  {totalBudget > 0 && (
                    <div className="bg-white/5 border-b border-white/10 px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <p className="text-[10px] text-secondary uppercase tracking-wider mb-1">Total Appropriation</p>
                        <p className="text-2xl font-bold font-outfit text-white flex items-center gap-2">
                          <Wallet size={16} className="text-accent-cyan" />
                          ₱ {totalBudget.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-secondary uppercase tracking-wider mb-1">Utilized Amount</p>
                        <p className="text-xl font-bold font-outfit text-accent-cyan">₱ {utilizedBudget.toLocaleString()}</p>
                      </div>
                      <div className="md:text-right">
                        <p className="text-[10px] text-secondary uppercase tracking-wider mb-1">Available Balance</p>
                        <p className="text-xl font-bold font-outfit text-accent-green">₱ {availableBudget.toLocaleString()}</p>
                      </div>
                    </div>
                  )}

                  <div className="p-6 space-y-8">

                    {/* Phase 1: Pending Pipeline (Pre-Procurement PRs) */}
                    {deptPrs.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-accent-purple"></span> Planning & Approvals Phase
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {deptPrs.map(pr => (
                            <div key={pr.id} className="bg-black/20 border border-white/5 rounded-lg p-4 relative">
                              <div className="flex justify-between items-start mb-2">
                                <StatusBadge status={pr.status} />
                                <div className="text-[10px] font-mono text-muted" title={pr.id}>ID: ...{pr.id.substring(pr.id.length - 8)}</div>
                              </div>
                              <h4 className="font-outfit font-semibold mb-1">{pr.title}</h4>
                              <p className="text-xs text-secondary line-clamp-2 mb-3">{pr.purpose}</p>

                              <div className="flex items-center gap-2 text-[10px] mt-2 border-t border-white/5 pt-3">
                                <span className={pr.budget_certified_by ? 'text-accent-green' : 'text-muted'}>
                                  {pr.budget_certified_by ? '✓ Budget Certified' : '○ Pending Budget'}
                                </span>
                                <span className="text-muted text-gray-600">•</span>
                                <span className={pr.bac_approved_by ? 'text-accent-green' : 'text-muted'}>
                                  {pr.bac_approved_by ? '✓ BAC Review' : '○ Pending BAC'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Phase 1.5: Budget Proposal Accountability */}
                    {deptBudgets.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4 flex items-center gap-2 mt-4">
                          <span className="w-2 h-2 rounded-full bg-accent-green"></span> Budget Approvals & Appropriations
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {deptBudgets.map(b => (
                            <div key={b.id} className="bg-black/20 border border-white/5 rounded-lg p-4 relative">
                              <div className="flex justify-between items-start mb-2">
                                <StatusBadge status={b.status} />
                                <div className="text-[10px] font-mono text-muted" title={b.id}>ID: ...{b.id.substring(b.id.length - 8)}</div>
                              </div>
                              <h4 className="font-outfit font-semibold mb-1">Fiscal Year {b.fiscal_year} Allocation</h4>
                              <p className="font-mono text-lg text-white mb-3">₱ {b.total_amount.toLocaleString()}</p>

                              {/* Budget Vote Progress Indicator */}
                              <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="flex items-center gap-1 text-[10px] text-accent-green bg-accent-green/10 px-2 py-0.5 rounded">
                                    <ThumbsUp size={10} /> {b.approve_count || 0}
                                  </div>
                                  <div className="flex items-center gap-1 text-[10px] text-accent-danger bg-accent-danger/10 px-2 py-0.5 rounded">
                                    <ThumbsDown size={10} /> {b.reject_count || 0}
                                  </div>
                                  <span className="text-[10px] text-muted">/ {b.votes_required} Required</span>
                                </div>

                                <button
                                  onClick={() => handleOpenVotes(b)}
                                  className="text-[10px] flex items-center gap-1 hover:text-white text-accent-cyan transition-colors"
                                >
                                  <Users size={10} /> View Votes
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Phase 2: Live Bidding & Post-Award Active Procurements */}
                    {deptProcs.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4 flex items-center gap-2 mt-4">
                          <span className="w-2 h-2 rounded-full bg-accent-cyan"></span> Active Procurements & Live Bidding
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {deptProcs.map((proj) => (
                            <div key={proj.id} className="glass-card hover:border-accent-cyan/50 group cursor-pointer relative overflow-hidden p-5">

                              <div className="absolute -top-10 -right-10 w-24 h-24 bg-accent-cyan/20 blur-xl rounded-full group-hover:bg-accent-cyan/40 transition-colors"></div>

                              <div className="flex justify-between items-start mb-3 relative z-10">
                                <StatusBadge status={proj.status} />
                                <div className="text-[10px] font-mono text-muted" title={proj.id}>ID: ...{proj.id.substring(proj.id.length - 8)}</div>
                              </div>

                              <h4 className="text-lg font-outfit font-bold mb-3 relative z-10">{proj.title}</h4>

                              <div className="border-t border-white/10 pt-4 flex justify-between items-end relative z-10">
                                <div>
                                  <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Target ABC</p>
                                  <p className="font-semibold text-accent-cyan text-sm">₱ {proj.abc.toLocaleString()}</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Bids Verified</p>
                                  <p className="font-mono font-semibold text-accent-purple text-sm">{proj.bid_count || 0}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Closing In</p>
                                  <p className="font-mono font-semibold text-accent-warning text-sm">{activeTimers[proj.id] || 'Calculating...'}</p>
                                </div>
                              </div>

                              <div className="border-t border-white/10 mt-4 pt-4 flex justify-between items-end relative z-10">
                                <div>
                                  <div className="text-xs text-secondary mt-1 max-w-[150px] truncate">{proj.funding_source}</div>
                                </div>

                                <div className="text-right">
                                  {(proj.status === 'POSTED' || proj.status === 'BIDDING_OPEN') && activeTimers[proj.id] !== 'Evaluation Started' ? (
                                    <Link href={`/public/procurements/${proj.id}/bid`}>
                                      <Button className="text-xs h-7 px-4 bg-accent-blue/20 text-accent-blue hover:bg-accent-blue/30 border border-accent-blue/30">
                                        Submit Bid
                                      </Button>
                                    </Link>
                                  ) : proj.status === 'AWARDED' ? (
                                    <>
                                      <p className="text-[10px] uppercase tracking-wider text-accent-green mb-1">Status</p>
                                      <p className="font-semibold text-white text-xs">Awarded</p>
                                    </>
                                  ) : proj.status === 'NTP_ISSUED' ? (
                                    <>
                                      <p className="text-[10px] uppercase tracking-wider text-accent-green mb-1">Status</p>
                                      <p className="font-semibold text-white text-xs">NTP Issued</p>
                                    </>
                                  ) : (
                                    <>
                                      <p className="text-[10px] uppercase tracking-wider text-accent-purple mb-1">Status</p>
                                      <p className="font-semibold text-secondary text-xs">Processing...</p>
                                    </>
                                  )}
                                </div>
                              </div>

                              {(proj.status === 'AWARDED' || proj.status === 'NTP_ISSUED') && (
                                <AwardResultsPanel procurementId={proj.id} />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Phase 4: Fund Releases */}
                    {deptFunds.length > 0 && (
                      <div className="mt-6">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-accent-green"></span> Fund Releases
                        </h3>
                        <div className="space-y-6">
                          {Array.from(new Set(deptFunds.map(f => f.procurement_id))).map(procurementId => {
                            const projectFunds = deptFunds.filter(f => f.procurement_id === procurementId);
                            const project = procurements.find(p => p.id === procurementId);
                            if (!project) return null;

                            return (
                              <div key={procurementId} className="bg-black/20 border border-white/5 rounded-xl p-4">
                                <h4 className="text-md font-outfit font-bold text-white mb-4 pl-3 border-l-2 border-accent-green">{project.title}</h4>
                                <div className="flex overflow-x-auto pb-4 gap-4 snap-x custom-scrollbar">
                                  {projectFunds.sort((a, b) => a.tranche_number - b.tranche_number).map((fund) => {
                                    const vendor = vendors.find(v => v.id === fund.vendor_id);

                                    let trancheLabel = "Release";
                                    if (fund.tranche_type === "MOBILIZATION") trancheLabel = "15% Mobilization Tranche";
                                    if (fund.tranche_type === "PROGRESS" || fund.tranche_type === "MILESTONE") trancheLabel = "Progress Tranche (up to 50%)";
                                    if (fund.tranche_type === "FINAL" || fund.tranche_type === "COMPLETION") trancheLabel = "Final Tranche (35%)";
                                    if (fund.tranche_type === "RETENTION_RELEASE") trancheLabel = "10% Retention Security Release";

                                    return (
                                      <div key={fund.id} className="min-w-[300px] w-80 shrink-0 snap-start glass-card hover:border-accent-green/50 group cursor-pointer relative overflow-hidden p-5 mt-1">
                                        <div className="absolute -top-10 -right-10 w-24 h-24 bg-accent-green/20 blur-xl rounded-full group-hover:bg-accent-green/40 transition-colors"></div>

                                        <div className="flex justify-between items-start mb-4 relative z-10">
                                          <div className="inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent-green/20 text-accent-green border border-accent-green/30">
                                            {fund.status === 'RELEASED' ? 'Funds Transferred' : 'Processing...'}
                                          </div>
                                          <div className="text-[10px] font-mono text-muted" title={fund.id}>ID: ...{fund.id.substring(fund.id.length - 8)}</div>
                                        </div>

                                        <div className="space-y-3 mb-4 relative z-10">
                                          <div>
                                            <p className="text-[10px] text-secondary uppercase tracking-wider">Recieving Vendor</p>
                                            <p className="text-sm text-gray-200">{vendor?.company_name || 'Unknown Vendor'}</p>
                                          </div>
                                          <div>
                                            <p className="text-[10px] text-secondary uppercase tracking-wider">Disbursement Payload</p>
                                            <p className="text-xs text-muted font-mono bg-white/5 p-1 rounded mt-1">
                                              {fund.tranche_number} - {trancheLabel}
                                            </p>
                                          </div>

                                          {(fund.status === 'RELEASED' || fund.inspector_signature) && (
                                            <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-white/5">
                                              <div>
                                                <p className="text-[9px] text-secondary uppercase tracking-wider">Treasury Transfer TxID</p>
                                                <p className="text-[10px] text-accent-cyan font-mono truncate">{fund.treasury_tx_id || 'N/A'}</p>
                                              </div>
                                              <div>
                                                <p className="text-[9px] text-secondary uppercase tracking-wider">Withholding Tax</p>
                                                <p className="text-[10px] text-accent-warning font-mono">₱ {fund.tax_deduction?.toLocaleString() || '0'}</p>
                                              </div>
                                            </div>
                                          )}
                                        </div>

                                        <div className="border-t border-white/10 mt-4 pt-4 flex justify-between items-end relative z-10">
                                          <div>
                                            <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Total Amount Released</p>
                                            <p className="font-semibold text-accent-green text-sm">₱ {(fund.amount || fund.requested_amount || 0).toLocaleString()}</p>
                                          </div>
                                          <div className="text-right">
                                            <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Date</p>
                                            <p className="font-mono font-semibold text-secondary text-xs">{new Date(fund.created_at).toLocaleDateString()}</p>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              );
            })}
        </div>
      )}



      {/* Feature section */}
      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="text-center space-y-3 p-6">
          <Globe size={32} className="mx-auto text-accent-blue" />
          <h3 className="font-bold font-outfit">Fully Open Data</h3>
          <p className="text-xs text-secondary">Every budget proposal, evaluation score, and awarded contract is visible to the public.</p>
        </div>
        <div className="text-center space-y-3 p-6 glass-panel border-accent-cyan/20">
          <ShieldCheck size={32} className="mx-auto text-accent-cyan" />
          <h3 className="font-bold font-outfit">Immutable Ledger</h3>
          <p className="text-xs text-secondary">Powered by cryptographic hashing. No past record, vote, or document can be secretly altered.</p>
        </div>
        <div className="text-center space-y-3 p-6">
          <Search size={32} className="mx-auto text-accent-purple" />
          <h3 className="font-bold font-outfit">Audit Trail Verification</h3>
          <p className="text-xs text-secondary">Citizens can independently re-verify the integrity of the entire chain of custody at any time.</p>
        </div>
      </div>



      {/* Vote Audit Modal */}
      {voteModalOpen && selectedBudgetForVotes && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overflow-y-auto flex items-center justify-center p-4">
          <div className="bg-[#0a0a0f]/95 border border-white/10 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-6 border-b border-white/5 flex justify-between items-start">
              <div>
                <h3 className="font-outfit text-xl font-bold flex items-center gap-2">
                  <ShieldCheck size={20} className="text-accent-cyan" />
                  Public Audit: Electoral Votes
                </h3>
                <p className="text-xs text-secondary mt-1 font-mono">Ledger ID: {selectedBudgetForVotes.id}</p>
              </div>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="bg-black/30 p-4 rounded-lg border border-white/5 mb-6">
                <p className="text-sm font-semibold mb-1">Proposed Appropriation</p>
                <p className="text-xl font-mono text-accent-cyan mb-2">₱ {selectedBudgetForVotes.total_amount.toLocaleString()}</p>
                <div className="flex items-center justify-between text-xs text-muted border-t border-white/10 pt-2 mt-2">
                  <span>Fiscal Year: {selectedBudgetForVotes.fiscal_year}</span>
                  <span>Required: {selectedBudgetForVotes.votes_required} signatures</span>
                </div>
              </div>

              <h4 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4">Immutable Cryptographic Signatures</h4>

              <div className="space-y-3">
                {(!budgetVotesMap[selectedBudgetForVotes.id] || budgetVotesMap[selectedBudgetForVotes.id].length === 0) ? (
                  <div className="text-center py-6 text-muted text-sm italic border border-dashed border-white/10 rounded-lg">
                    No cryptographic signatures logged on chain yet.
                  </div>
                ) : (
                  budgetVotesMap[selectedBudgetForVotes.id].map(v => {
                    const exec = executives.find(e => e.id === v.actor_id);
                    const name = exec ? exec.full_name : v.actor_id;
                    const position = exec ? exec.position_title : 'Unknown Official';
                    const isApprove = v.vote === 'APPROVE';

                    return (
                      <div key={v.id} className="p-3 bg-white/5 border border-white/10 rounded flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded flex items-center justify-center ${isApprove ? 'bg-accent-green/20 text-accent-green' : 'bg-accent-danger/20 text-accent-danger'}`}>
                            {isApprove ? <ThumbsUp size={14} /> : <ThumbsDown size={14} />}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-white">{name}</p>
                            <p className="text-[10px] text-muted">{position}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-xs font-bold ${isApprove ? 'text-accent-green' : 'text-accent-danger'}`}>
                            {isApprove ? 'APPROVED' : 'DECLINED'}
                          </p>
                          <p className="text-[9px] text-muted mt-1 font-mono">
                            {new Date(v.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/5 flex justify-end bg-black/40">
              <Button variant="ghost" onClick={handleCloseVotes}>Close Audit</Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
