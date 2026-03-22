'use client';

import { useEffect, useState, useRef, FormEvent } from 'react';
import { Upload, FileCheck2, CheckCircle2, Building2, X, FileText } from 'lucide-react';
import { Button, Input, Select, StatusBadge } from '@/components/ui';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useAuth } from '@/contexts/AuthContext';
import { createPortal } from 'react-dom';
import Link from 'next/link';

export default function ProjectsProposalsPage() {
  const { user } = useAuth();
  const [purchaseRequests, setPurchaseRequests] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [executives, setExecutives] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');

  // Procurement Creation State
  const [timelineModal, setTimelineModal] = useState<any>(null);
  const [timelineStart, setTimelineStart] = useState<Date | null>(null);
  const [timelineEnd, setTimelineEnd] = useState<Date | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchData = () => {
    Promise.all([
      fetch('/api/purchase-requests').then(res => res.json()),
      fetch('/api/departments').then(res => res.json()),
      fetch('/api/executives').then(res => res.json()),
      fetch('/api/budgets').then(res => res.json()),
    ]).then(([prData, deptData, execData, budgetData]) => {
      setPurchaseRequests(prData.purchase_requests || []);
      setDepartments(deptData.departments || []);
      setExecutives(execData.executives || []);
      setBudgets(budgetData.budgets || []);
    });
  };

  useEffect(() => { fetchData(); }, []);



  const handlePrAction = async (id: string, action: string, privateKey: string, act_id: string) => {
    if (!privateKey.trim() || !act_id.trim()) { alert('Executive ID and Private Key required'); return; }
    try {
      const res = await fetch(`/api/purchase-requests/${id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actor_id: act_id, private_key: privateKey, action })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(`Success! Signature Hash: ${data.digital_signature}`);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateProcurement = (pr: any) => {
    setTimelineModal(pr);
    setTimelineStart(null);
    setTimelineEnd(null);
  };

  const submitProcurement = async (e: any) => {
    e.preventDefault();
    if (!timelineStart || !timelineEnd) {
      alert('Please set both start and end timeline dates.');
      return;
    }

    const toLocalISOString = (date: Date) => {
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.000+08:00`;
    };

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/procurements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department_id: timelineModal.department_id,
          title: timelineModal.title,
          description: timelineModal.purpose,
          abc: timelineModal.amount || 0,
          funding_source: "Local Government Fund",
          timeline_start: toLocalISOString(timelineStart),
          timeline_end: toLocalISOString(timelineEnd),
          app_document_hash: timelineModal.document_hash,
          actor_id: timelineModal.app_inclusion_signed_by || 'SYSTEM',
          purchase_request_id: timelineModal.id
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      alert('Procurement Project successfully created in the Pipeline with Timelines!');
      setTimelineModal(null);
      window.location.href = '/procurements';
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Derived filtered state for mapping
  const visibleDepartments = departments.filter(d => selectedDepartmentId ? d.id === selectedDepartmentId : true);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Project & <span className="gradient-text">Procurement Proposals</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            Draft, review, and approve the initial Purchase Requests (PRs) grouping by department.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex justify-end">
          <Link href="/projects/new">
            <Button>Submit New Proposal</Button>
          </Link>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        {/* Active Purchase Requests Header & Filters */}
        <div className="flex flex-col xl:flex-row justify-between xl:items-center gap-4 border-b border-white/10 pb-6">
          <div>
            <h2 className="text-xl font-outfit font-bold mb-2">Proposal Tracker</h2>
            <StatusBadge status={`${
              selectedDepartmentId 
                ? purchaseRequests.filter(pr => pr.department_id === selectedDepartmentId).length 
                : purchaseRequests.length
            } Total Proposals`} />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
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
        </div>

        {/* Mapped Department Proposals */}
        <div className="space-y-8">
          {purchaseRequests.length === 0 ? (
            <div className="text-center py-12 text-secondary border border-dashed border-white/10 rounded-lg glass-panel">
              No proposals yet.
            </div>
          ) : visibleDepartments.length === 0 ? (
            <div className="text-center py-12 text-secondary border border-dashed border-white/10 rounded-lg glass-panel">
              No Departments registered for this LGU Jurisdiction.
            </div>
          ) : (
            visibleDepartments.map(dept => {
              const deptPrs = purchaseRequests.filter(pr => pr.department_id === dept.id);
              if (deptPrs.length === 0) return null; // Only show departments with proposals

              return (
                <div key={dept.id} className="border border-white/10 rounded-xl overflow-hidden glass-panel">
                  <div className="bg-white/5 px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <h2 className="text-xl font-outfit font-bold flex items-center gap-2">
                      <Building2 size={18} className="text-accent-cyan" /> {dept.name}
                    </h2>
                    <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-1 bg-white/10 rounded text-secondary">
                      {deptPrs.length} Proposals
                    </span>
                  </div>

                  <div className="p-6 grid gap-4">
                    {deptPrs.map((pr) => (
                      <div key={pr.id} className="bg-black/20 p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 rounded-lg border border-white/5 hover:border-white/20 transition-colors cursor-default">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-semibold text-lg">{pr.title}</h3>
                            <StatusBadge status={pr.status} />
                          </div>
                          <p className="text-xs text-muted leading-relaxed line-clamp-2 mt-2">{pr.purpose}</p>

                          {pr.document_hash && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {(pr.file_name || pr.document_hash) && (() => {
                                const displayName = pr.file_name || 'Attached Document';
                                const displayPath = pr.file_path || (pr.document_hash ? `/uploads/${pr.document_hash}.pdf` : null);
                                return (
                                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 border border-white/10 text-white text-[10px] font-medium">
                                    <FileText size={12} className="text-accent-cyan" />
                                    {displayPath ? (
                                      <a href={displayPath} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-accent-cyan transition-colors">
                                        {displayName}
                                      </a>
                                    ) : (
                                      displayName
                                    )}
                                  </div>
                                );
                              })()}
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent-cyan/10 border border-accent-cyan/20 text-accent-cyan text-[10px] font-mono" title={pr.document_hash}>
                                <FileCheck2 size={12} /> HASH: {pr.document_hash.substring(0, 16)}...
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-green/10 border border-accent-green/20 text-accent-green text-[10px] font-mono">
                                ₱{(pr.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          )}
                          {!pr.document_hash && (
                            <div className="mt-3">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-green/10 border border-accent-green/20 text-accent-green text-[10px] font-mono">
                                ₱{(pr.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Signature Block */}
                        <div className="flex flex-col gap-2 min-w-[250px] bg-black/40 p-3 rounded border border-white/5">
                          <p className="text-xs font-semibold mb-1 border-b border-white/10 pb-1">Signature Progression</p>

                          <div className="flex justify-between text-xs items-center gap-4">
                            <span className={pr.budget_certified_by ? 'text-accent-green flex-shrink-0' : 'text-secondary flex-shrink-0'}>1. Treasury Department</span>
                            {pr.status === 'PENDING_BUDGET' ? (
                              <PrSignAction pr={pr} action="CERTIFY_BUDGET" onSign={handlePrAction} executives={executives} targetPosition="Budget" />
                            ) : pr.budget_certified_by ? (
                              <div className="flex items-center gap-1.5 text-accent-green text-[10px] text-right">
                                <span className="truncate max-w-[120px]" title={executives.find(e => e.id === pr.budget_certified_by)?.full_name || pr.budget_certified_by}>
                                  {executives.find(e => e.id === pr.budget_certified_by)?.full_name || 'Signed'}
                                </span>
                                <CheckCircle2 size={14} className="flex-shrink-0" />
                              </div>
                            ) : null}
                          </div>

                          <div className="flex justify-between text-xs items-center gap-4">
                            <span className={pr.bac_approved_by ? 'text-accent-green flex-shrink-0' : 'text-secondary flex-shrink-0'} title="BAC certifies the fund availability for the project">2. BAC Validation</span>
                            {pr.status === 'BUDGET_CERTIFIED' ? (
                              <PrSignAction pr={pr} action="BAC_FUNDS_CERTIFY" onSign={handlePrAction} executives={executives} targetPosition="BAC Chairman" />
                            ) : pr.bac_approved_by ? (
                              <div className="flex items-center gap-1.5 text-accent-green text-[10px] text-right">
                                <span className="truncate max-w-[120px]" title={executives.find(e => e.id === pr.bac_approved_by)?.full_name || pr.bac_approved_by}>
                                  {executives.find(e => e.id === pr.bac_approved_by)?.full_name || 'Signed'}
                                </span>
                                <CheckCircle2 size={14} className="flex-shrink-0" />
                              </div>
                            ) : null}
                          </div>

                          <div className="flex justify-between text-xs items-center gap-4">
                            <span className={pr.app_inclusion_signed_by ? 'text-accent-green flex-shrink-0' : 'text-secondary flex-shrink-0'}>3. APP Authority</span>
                            {pr.status === 'BAC_APPROVED' ? (
                              <PrSignAction pr={pr} action="INCLUDE_APP" onSign={handlePrAction} executives={executives} targetPosition="Mayor" />
                            ) : pr.app_inclusion_signed_by ? (
                              <div className="flex items-center gap-1.5 text-accent-green text-[10px] text-right">
                                <span className="truncate max-w-[120px]" title={executives.find(e => e.id === pr.app_inclusion_signed_by)?.full_name || pr.app_inclusion_signed_by}>
                                  {executives.find(e => e.id === pr.app_inclusion_signed_by)?.full_name || 'Signed'}
                                </span>
                                <CheckCircle2 size={14} className="flex-shrink-0" />
                              </div>
                            ) : null}
                          </div>

                          {pr.status === 'APP_INCLUDED' && !pr.procurement_id && (
                            <Button
                              className="mt-2 w-full text-xs"
                              variant="secondary"
                              onClick={() => handleCreateProcurement(pr)}
                            >
                              Create Procurement Project
                            </Button>
                          )}
                          {pr.procurement_id && (
                            <div className="mt-2 text-[10px] text-center text-accent-cyan bg-accent-cyan/10 border border-accent-cyan/20 rounded py-1.5 flex items-center justify-center gap-1">
                              <CheckCircle2 size={12} /> Promoted to Pipeline
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {timelineModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-6 w-full max-w-md shadow-2xl absolute top-[10vh] left-1/2 -translate-x-1/2 mb-[10vh]">
            <button
              onClick={() => setTimelineModal(null)}
              className="absolute top-4 right-4 text-secondary hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-outfit font-bold mb-2">Configure Project Timeline</h2>
            <p className="text-xs text-secondary mb-6 leading-relaxed">
              Before promoting this Proposal to the Active Procurement Pipeline, you must establish the mandatory timeline bounded window for the Posting and Bidding phases.
            </p>

            <form onSubmit={submitProcurement} className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-secondary mb-1 block">Timeline Start (Posting Date)</label>
                <DatePicker
                  selected={timelineStart}
                  onChange={(date: Date | null) => setTimelineStart(date)}
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  timeCaption="Time"
                  dateFormat="MMMM d, yyyy h:mm aa"
                  className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-sm transition-all focus:outline-none focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/10 placeholder-gray-600 outline-none text-white"
                  placeholderText="Select start date and time..."
                  required
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-wider text-secondary mb-1 block">Timeline End (Bidding Closes)</label>
                <DatePicker
                  selected={timelineEnd}
                  onChange={(date: Date | null) => setTimelineEnd(date)}
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  timeCaption="Time"
                  dateFormat="MMMM d, yyyy h:mm aa"
                  className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-sm transition-all focus:outline-none focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/10 placeholder-gray-600 outline-none text-white"
                  placeholderText="Select end date and time..."
                  required
                />
              </div>

              <div className="pt-4 flex gap-3">
                <Button variant="ghost" type="button" onClick={() => setTimelineModal(null)} className="flex-1">Cancel</Button>
                <Button variant="primary" type="submit" className="flex-1" isLoading={isSubmitting}>Publish to Pipeline</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function PrSignAction({ pr, action, onSign, executives, targetPosition }: { pr: any, action: string, onSign: any, executives: any[], targetPosition: string }) {
  const [acting, setActing] = useState(false);
  const [privateKey, setPrivateKey] = useState('');

  // Auto-resolve executive logic mapping against database payload structure 
  let targetedExec = executives.find(e => {
    const effectiveLguId = pr.lgu_id || 'lgu-default';
    if (e.lgu_id !== effectiveLguId) return false;
    const pos = (e.position_title || '').toLowerCase();
    if (targetPosition === 'Budget') {
      return pos.includes('treasurer') || pos.includes('budget');
    }
    return pos.includes(targetPosition.toLowerCase());
  });

  if (!acting) {
    return (
      <button onClick={() => setActing(true)} className="text-accent-cyan hover:underline hover:text-white px-2 py-1 rounded bg-accent-cyan/10 transition-colors border border-accent-cyan/20 text-[10px]">
        Sign
      </button>
    );
  }

  if (!targetedExec) {
    return (
      <>
        <button onClick={() => setActing(true)} className="text-accent-cyan hover:underline hover:text-white px-2 py-1 rounded bg-accent-cyan/10 transition-colors border border-accent-cyan/20 text-[10px]">
          Sign
        </button>
        {acting && typeof document !== 'undefined' && createPortal(
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-[#0a0a0f] border border-white/10 rounded-xl p-8 w-full max-w-lg shadow-2xl relative">
              <h3 className="text-lg font-outfit font-bold text-accent-warning mb-2">Requirement Missing</h3>
              <p className="text-sm text-secondary mb-6">No registered <strong>{targetPosition}</strong> found in this LGU.</p>
              <div className="flex justify-end border-t border-white/5 pt-4">
                <Button variant="secondary" onClick={() => setActing(false)}>Close</Button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </>
    );
  }

  return (
    <>
      <button onClick={() => setActing(true)} className="text-accent-cyan hover:underline hover:text-white px-2 py-1 rounded bg-accent-cyan/10 transition-colors border border-accent-cyan/20 text-[10px]">
        Sign
      </button>

      {acting && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0a0a0f] border border-white/10 rounded-xl w-full max-w-xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-white/5 shrink-0">
              <h3 className="text-xl font-outfit font-bold flex items-center gap-2">
                <FileCheck2 className="text-accent-cyan" size={20} />
                Cryptographic Signature
              </h3>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="bg-white/5 border border-white/10 rounded-lg p-4 mb-4 flex justify-between items-center">
                <div>
                  <p className="text-xs text-secondary uppercase tracking-wider mb-1">Target Signatory</p>
                  <p className="font-semibold text-lg text-white">{targetedExec.full_name}</p>
                  <p className="text-sm text-accent-cyan">{targetedExec.position_title}</p>
                </div>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg p-4 mb-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-accent-cyan">Budget/Treasury Department</p>
                  <p className="text-xs text-secondary tracking-wider mb-1">Budget Office certifies fund availability</p>
                  <p className="text-sm text-accent-cyan">BAC Validation</p>
                  <p className="text-xs text-secondary tracking-wider mb-1">BAC reviews procurement method</p>
                  <p className="text-sm text-accent-cyan">Approving Authority / Mayor</p>
                  <p className="text-xs text-secondary tracking-wider mb-1">Approving Authority signs APP inclusion</p>
                </div>
              </div>

              <div className="space-y-3 mb-2 pt-2">
                <label className="block text-sm font-medium text-secondary">Private Authentication Key</label>
                <textarea
                  placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                  className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-xs font-mono text-gray-100 transition-all focus:outline-none focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/10 placeholder-gray-600 custom-scrollbar resize-none"
                  rows={6}
                  value={privateKey}
                  onChange={e => setPrivateKey(e.target.value)}
                />
                <p className="text-xs text-muted">This action securely signs the document hash to the immutable ledger.</p>
              </div>
            </div>

            <div className="p-6 border-t border-white/5 flex justify-end gap-3 bg-black/40 shrink-0 rounded-b-xl">
              <Button variant="ghost" onClick={() => setActing(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => { onSign(pr.id, action, privateKey, targetedExec.id); setActing(false); }}>
                Sign Document Hash
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
