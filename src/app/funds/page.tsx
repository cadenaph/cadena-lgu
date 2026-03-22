'use client';

import { useEffect, useState, FormEvent } from 'react';
import { 
  CheckCircle2, Building2, CheckSquare, Search, FileText, 
  Wallet, Landmark, Receipt, FileSignature, ArrowRight, ShieldCheck, User
} from 'lucide-react';
import { Button, StatusBadge, Modal, Input } from '@/components/ui';

const PIPELINE_STEPS = [
  { id: 'PENDING_BAC', label: 'BAC Sec Review', icon: Search, color: 'text-accent-blue' },
  { id: 'PENDING_INSPECTION', label: 'Inspection', icon: CheckSquare, color: 'text-accent-purple' },
  { id: 'PENDING_BUDGET', label: 'Budget/Retention', icon: Wallet, color: 'text-accent-cyan' },
  { id: 'PENDING_ACCOUNTING', label: 'Accounting', icon: Receipt, color: 'text-accent-purple' },
  { id: 'PENDING_APPROVAL', label: 'Multi-Sig', icon: FileSignature, color: 'text-accent-cyan' },
  { id: 'PENDING_TREASURY', label: 'Treasury Release', icon: Landmark, color: 'text-accent-green' }
];

export default function FundsPipelinePage() {
  const [funds, setFunds] = useState<any[]>([]);
  const [clearedFunds, setClearedFunds] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Signatory config (fetched once on mount)
  const [signatoryConfig, setSignatoryConfig] = useState<{ steps: any[], slots: any[] }>({ steps: [], slots: [] });

  // Modal State
  const [selectedFund, setSelectedFund] = useState<any>(null);
  const [modalType, setModalType] = useState<string>('');
  
  // Phase Form States
  const [inspectionFindings, setInspectionFindings] = useState('All structural milestones confirmed per contract.');
  const [retentionAmount, setRetentionAmount] = useState('0');
  const [taxDeduction, setTaxDeduction] = useState('0');
  const [voucherId, setVoucherId] = useState('');
  const [txId, setTxId] = useState('');
  const [bankRef, setBankRef] = useState('');

  // Signatory key states
  const [signatoryKey, setSignatoryKey] = useState('');
  const [multisigKeys, setMultisigKeys] = useState<Record<string, string>>({});

  const refreshFunds = () => {
    fetch('/api/funds')
      .then(r => r.json())
      .then(d => { setFunds(d.funds || []); setIsLoading(false); });
    
    fetch('/api/funds/cleared')
      .then(r => r.json())
      .then(d => setClearedFunds(d.funds || []));
  };

  useEffect(() => {
    refreshFunds();
    fetch('/api/pipeline-signatories')
      .then(r => r.json())
      .then(d => setSignatoryConfig({ steps: d.steps || [], slots: d.slots || [] }));
  }, []);

  const getStepSignatory = (stepKey: string) =>
    signatoryConfig.steps.find(s => s.step_key === stepKey);

  const assignedSlots = signatoryConfig.slots.filter(s => s.executive_id);

  const openActionModal = (fund: any, type: string) => {
    setSelectedFund(fund);
    setModalType(type);
    setSignatoryKey('');
    setMultisigKeys({});
    
    if (type === 'PENDING_BUDGET') {
      setRetentionAmount((fund.requested_amount * 0.10).toString());
    }
    if (type === 'PENDING_ACCOUNTING') {
      const retention = fund.retention_amount || 0;
      setTaxDeduction(((fund.requested_amount - retention) * 0.05).toString());
      setVoucherId(`DV-2026-${Math.floor(Math.random() * 9000) + 1000}`);
    }
    if (type === 'PENDING_TREASURY') {
      setTxId(`TXN-${Math.random().toString(36).substring(7).toUpperCase()}`);
      setBankRef(`LBP-REF-${Math.floor(Math.random() * 900000)}`);
    }
  };

  const handleAdvance = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFund) return;
    setIsSubmitting(true);

    try {
      let payload: any = {
        current_status: selectedFund.status,
        signatory_key: signatoryKey || undefined,
      };
      
      if (modalType === 'PENDING_BAC') {
        payload.next_status = 'PENDING_INSPECTION';
      } else if (modalType === 'PENDING_INSPECTION') {
        payload.next_status = 'PENDING_BUDGET';
        payload.inspection_findings = inspectionFindings;
        payload.inspector_signature = signatoryKey;
      } else if (modalType === 'PENDING_BUDGET') {
        payload.next_status = 'PENDING_ACCOUNTING';
        payload.retention_amount = parseFloat(retentionAmount);
      } else if (modalType === 'PENDING_ACCOUNTING') {
        payload.next_status = 'PENDING_APPROVAL';
        payload.tax_deduction = parseFloat(taxDeduction);
        payload.accounting_voucher_id = voucherId;
        payload.net_release_amount = (selectedFund.requested_amount - (selectedFund.retention_amount || 0) - parseFloat(taxDeduction));
      } else if (modalType === 'PENDING_APPROVAL') {
        payload.next_status = 'PENDING_TREASURY';
        payload.signatory_key = undefined; // multi-sig uses multisig_keys array
        payload.multisig_keys = assignedSlots.map(slot => ({
          slot_id: slot.id,
          private_key: multisigKeys[slot.id] || ''
        }));
      } else if (modalType === 'PENDING_TREASURY') {
        payload.next_status = 'RELEASED';
        payload.treasury_tx_id = txId;
        payload.bank_reference = bankRef;
      }

      const res = await fetch(`/api/funds/${selectedFund.id}/advance`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      alert('Fund Phase successfully advanced!');
      setModalType('');
      setSelectedFund(null);
      refreshFunds();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Renders the assigned signatory info banner for a step modal
  const SignatoryBanner = ({ stepKey }: { stepKey: string }) => {
    const sig = getStepSignatory(stepKey);
    if (!sig?.executive_name) return (
      <div className="flex items-center gap-2 text-xs text-muted bg-white/5 border border-white/10 rounded-lg px-3 py-2 mb-4">
        <ShieldCheck size={13} className="text-muted shrink-0" />
        <span>No signatory assigned — step will advance without key verification.</span>
      </div>
    );
    return (
      <div className={`flex items-center gap-3 rounded-lg px-4 py-3 mb-4 border ${sig.executive_public_key ? 'bg-accent-green/5 border-accent-green/20' : 'bg-amber-500/5 border-amber-500/20'}`}>
        <ShieldCheck size={15} className={sig.executive_public_key ? 'text-accent-green' : 'text-amber-400'} />
        <div>
          <p className="text-xs font-semibold">{sig.executive_name} <span className="font-normal text-muted">· {sig.executive_position}</span></p>
          <p className="text-[10px] text-muted mt-0.5">
            {sig.executive_public_key ? 'Key pair configured — enter private key below' : '⚠️ No key pair generated yet — assign one in Settings → Executives'}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in relative z-10 w-full overflow-x-hidden">
      
      <div className="flex justify-between items-end gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Disbursement <span className="gradient-text">Master Pipeline</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            Real-time digital twin of the 8-Step Treasury Dispersal circuit.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted">Synchronizing Ledger Operations...</div>
      ) : (
        <div className="flex gap-6 overflow-x-auto pb-8 snap-x items-stretch">
          {PIPELINE_STEPS.map((step) => {
            const columnFunds = funds.filter(f => f.status === step.id);
            const StepIcon = step.icon;
            const stepSig = getStepSignatory(step.id);

            return (
              <div key={step.id} className="min-w-[320px] max-w-[320px] flex flex-col snap-start shrink-0">
                <div className="flex items-center justify-between px-4 py-3 bg-white/5 border border-white/10 rounded-t-xl">
                  <div className="flex items-center gap-2">
                    <StepIcon size={16} className={step.color} />
                    <h3 className="text-sm font-semibold tracking-wide whitespace-nowrap">{step.label}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {stepSig?.executive_name && (
                      <span title={stepSig.executive_name} className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded font-mono text-muted flex items-center gap-1">
                        <User size={9} /> {stepSig.executive_name.split(' ')[0]}
                      </span>
                    )}
                    <span className="text-xs bg-black/40 px-2 py-0.5 rounded font-mono text-secondary">{columnFunds.length}</span>
                  </div>
                </div>

                <div className="flex-1 bg-black/20 border-x border-b border-white/5 rounded-b-xl p-3 space-y-3 overflow-y-auto">
                  {columnFunds.map(fund => (
                    <div 
                      key={fund.id} 
                      className="group bg-[#111116] border border-white/10 rounded-lg p-4 hover:border-accent-purple/50 transition-colors shadow-lg cursor-pointer flex flex-col justify-between"
                      onClick={() => fund.status !== 'RELEASED' ? openActionModal(fund, step.id) : null}
                    >
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[9px] uppercase font-mono tracking-wider bg-white/10 px-1.5 py-0.5 rounded text-secondary">
                            {fund.id.substring(0,8)}
                          </span>
                          <span className="text-[10px] font-bold text-accent-cyan uppercase">
                            {fund.tranche_type.replace('_', ' ')}
                          </span>
                        </div>
                        <h4 className="font-outfit font-semibold text-sm leading-tight mb-3 line-clamp-2">
                          {fund.proc_title || 'Linked Procurement Project'}
                        </h4>
                      </div>

                      <div className="border-t border-white/10 pt-3 mt-auto">
                        <div className="flex justify-between items-end">
                          <div>
                            <p className="text-[9px] uppercase tracking-wider text-muted mb-0.5">Amount</p>
                            <p className="text-sm font-bold font-mono text-accent-green">₱ {fund.requested_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                          </div>
                          {fund.status !== 'RELEASED' && (
                            <ArrowRight size={14} className="text-accent-blue opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {columnFunds.length === 0 && (
                    <div className="h-24 border border-dashed border-white/5 rounded-lg flex items-center justify-center text-xs text-muted">
                      Empty Queue
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cleared Funds History Section */}
      <div className="mt-12 pt-8 border-t border-white/10">
        <h2 className="text-2xl font-outfit font-bold tracking-tight mb-2 flex items-center gap-2">
          <CheckCircle2 className="text-accent-green" /> Cleared Fund Releases
        </h2>
        <p className="text-secondary text-sm max-w-2xl mb-8">
          Historical timeline of fully executed disbursements and their cryptographic verification stamps.
        </p>

        {clearedFunds.length === 0 ? (
          <div className="text-muted text-sm border border-dashed border-white/10 rounded-xl p-8 text-center">No cleared fund releases found.</div>
        ) : (
          <div className="grid gap-8 max-w-5xl">
            {Object.entries(
              clearedFunds.reduce((acc, fund) => {
                const title = fund.proc_title || 'Linked Procurement Project';
                if (!acc[title]) acc[title] = [];
                acc[title].push(fund);
                return acc;
              }, {} as Record<string, any[]>)
            ).map(([projectTitle, projectFunds]: [string, any]) => {
              const totalReleased = projectFunds.reduce((sum: number, f: any) => sum + (f.net_release_amount || f.requested_amount), 0);
              const totalTaxes = projectFunds.reduce((sum: number, f: any) => sum + (f.tax_deduction || 0), 0);
              const totalRetention = projectFunds.reduce((sum: number, f: any) => sum + (f.retention_amount || 0), 0);
              const firstFund = projectFunds[0];

              return (
              <div key={projectTitle} className="bg-[#111116] border border-white/10 rounded-xl overflow-hidden shadow-lg">
                <div className="bg-white/5 px-6 py-4 border-b border-white/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="text-lg font-outfit font-semibold text-white/90">{projectTitle}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-secondary">
                      <span className="bg-white/10 px-2 py-0.5 rounded text-white/80">{projectFunds.length} Cleared Tranche{projectFunds.length !== 1 ? 's' : ''}</span>
                      {firstFund?.department_name && <span className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-white/20"></span>{firstFund.department_name}</span>}
                      {firstFund?.lgu_name && <span className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-white/20"></span>{firstFund.lgu_name}</span>}
                    </div>
                  </div>
                  <div className="text-left md:text-right shrink-0 border-t border-white/10 md:border-t-0 pt-3 md:pt-0 w-full md:w-auto">
                    <p className="text-[10px] uppercase tracking-wider text-muted mb-0.5">Total Project Dispersal</p>
                    <p className="text-xl font-bold font-mono text-accent-green mb-1">₱ {totalReleased.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    {totalRetention > 0 && <p className="text-[10px] text-secondary font-mono mb-0.5"><span className="opacity-70">Total Retention:</span> <span className="text-white">₱ {totalRetention.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>}
                    {totalTaxes > 0 && <p className="text-[10px] text-secondary font-mono"><span className="opacity-70">Total Withholding Tax:</span> <span className="text-white">₱ {totalTaxes.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>}
                  </div>
                </div>
                
                <div className="divide-y divide-white/5">
                  {projectFunds.map((fund: any) => (
                    <a key={fund.id} href={`/funds/${fund.id}`} className="block p-6 hover:bg-white/5 transition-colors group">
                      <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center gap-3">
                          <span className="text-xs uppercase font-mono tracking-wider bg-white/10 px-2 py-1 rounded text-secondary group-hover:bg-accent-green/20 group-hover:text-accent-green transition-colors">{fund.id.substring(0,8)}...</span>
                          <span className="text-xs font-bold text-accent-cyan uppercase">{fund.tranche_type.replace('_', ' ')} TRANCHE {fund.tranche_type !== 'RETENTION_RELEASE' && `(${fund.tranche_number})`}</span>
                        </div>
                        <div className="text-right flex flex-col items-end justify-center">
                          {fund.retention_amount > 0 && <p className="text-[10px] text-secondary font-mono mb-0.5"><span className="opacity-70">Retention:</span> <span className="text-white">₱ {fund.retention_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>}
                          {fund.tax_deduction > 0 && <p className="text-[10px] text-secondary font-mono mb-2"><span className="opacity-70">Withholding Tax:</span> <span className="text-white">₱ {fund.tax_deduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>}
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted mb-0.5">Final Disbursed Amount</p>
                            <p className="text-lg font-bold font-mono text-accent-green leading-none">₱ {(fund.net_release_amount || fund.requested_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex gap-4 text-xs text-muted overflow-x-auto pb-2 scrollbar-none snap-x">
                        {fund.history && fund.history.map((h: any, i: number) => (
                          <div key={i} className="flex flex-col min-w-max border-l-2 border-accent-green/30 pl-3">
                            <span className="font-semibold text-white/80">{h.action_type.replace('PHASE_ADVANCED_', '').replace(/_/g, ' ')}</span>
                            <span className="font-mono text-[10px] opacity-70">
                              {new Date(h.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              {' '}
                              {new Date(h.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))}
                        {(!fund.history || fund.history.length === 0) && <span className="italic">No digital ledger history found.</span>}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Unified Action Modal */}
      <Modal isOpen={!!modalType} onClose={() => setModalType('')} title="Process Disbursement Phase">
        {selectedFund && (
          <form onSubmit={handleAdvance} className="space-y-6">
            
            <div className="bg-black/30 border border-white/10 p-4 rounded-xl mb-2">
              <p className="text-[10px] uppercase text-secondary mb-1">Processing Payment Ref</p>
              <p className="font-mono text-xs">{selectedFund.id}</p>
              <div className="mt-2 flex justify-between text-sm">
                <span className="text-muted">Requested Base:</span>
                <span className="font-bold text-accent-green">₱ {selectedFund.requested_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              {selectedFund.document_url && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <a href={selectedFund.document_url} target="_blank" rel="noopener noreferrer" className="flex items-center text-xs text-accent-cyan hover:underline w-fit">
                    <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
                    View Attached Payment Support Document
                  </a>
                </div>
              )}
            </div>

            {/* Step 1: BAC */}
            {modalType === 'PENDING_BAC' && (
              <div className="space-y-4">
                <SignatoryBanner stepKey="PENDING_BAC" />
                <p className="text-sm">Validate the Vendor's submitted Billing Documents against the contract bounds.</p>
                <div className="p-3 border border-white/10 rounded-lg">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" required className="rounded bg-black border-white/20 text-accent-blue" />
                    <span>Vendor Invoice #{selectedFund.invoice_number || 'N/A'} Verified</span>
                  </label>
                </div>
                <div className="p-3 border border-white/10 rounded-lg">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" required className="rounded bg-black border-white/20 text-accent-blue" />
                    <span>Phase requirement bounds checked</span>
                  </label>
                </div>
                {getStepSignatory('PENDING_BAC')?.executive_id && (
                  <Input label="BAC Secretary Private Key" id="bacKey" type="password" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Paste private key..." />
                )}
              </div>
            )}

            {/* Step 2: Inspection */}
            {modalType === 'PENDING_INSPECTION' && (
              <div className="space-y-4">
                <SignatoryBanner stepKey="PENDING_INSPECTION" />
                <p className="text-sm text-secondary">The Project Engineer must verify physical delivery of the milestone.</p>
                <Input label="Inspection/Quality Findings" id="inspection" required value={inspectionFindings} onChange={e => setInspectionFindings(e.target.value)} />
                {getStepSignatory('PENDING_INSPECTION')?.executive_id ? (
                  <Input label="Engineer Private Key (Cryptographic Signature)" id="inspKey" type="password" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Paste private key..." />
                ) : (
                  <Input label="Engineer Cryptographic Signature" id="sig" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Signature..." />
                )}
              </div>
            )}

            {/* Step 3: Budget */}
            {modalType === 'PENDING_BUDGET' && (
              <div className="space-y-4">
                <SignatoryBanner stepKey="PENDING_BUDGET" />
                <p className="text-sm text-secondary">Budget office enforces 10% retention mappings on progressive tranches.</p>
                <Input label="Retention Deduction (₱)" type="number" id="retention" required value={retentionAmount} onChange={e => setRetentionAmount(e.target.value)} />
                {getStepSignatory('PENDING_BUDGET')?.executive_id && (
                  <Input label="Budget Officer Private Key" id="budgetKey" type="password" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Paste private key..." />
                )}
              </div>
            )}

            {/* Step 4: Accounting */}
            {modalType === 'PENDING_ACCOUNTING' && (
              <div className="space-y-4">
                <SignatoryBanner stepKey="PENDING_ACCOUNTING" />
                <p className="text-sm text-secondary">Accounting generates the Disbursement Voucher and computes final withholding tax.</p>
                <Input label="Disbursement Voucher (DV) Number" id="dv" required value={voucherId} onChange={e => setVoucherId(e.target.value)} />
                <Input label="Withholding Tax Deduction (₱)" type="number" id="tax" required value={taxDeduction} onChange={e => setTaxDeduction(e.target.value)} />
                {getStepSignatory('PENDING_ACCOUNTING')?.executive_id && (
                  <Input label="Accountant Private Key" id="accKey" type="password" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Paste private key..." />
                )}
              </div>
            )}

            {/* Step 5: Multi-Sig Approval */}
            {modalType === 'PENDING_APPROVAL' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-accent-purple bg-accent-purple/5 border border-accent-purple/20 rounded-lg px-3 py-2">
                  <ShieldCheck size={13} /> Multi-Signature Authorization — all assigned signatories must sign (any order)
                </div>
                <p className="text-sm text-secondary">Awaiting multi-signature authorization for Treasury dispatch.</p>
                {assignedSlots.length === 0 ? (
                  <div className="text-sm text-amber-400 bg-amber-500/5 border border-amber-500/20 rounded-lg p-4">
                    ⚠️ No multi-sig slots assigned. Go to <strong>Settings → Disbursement Signatories</strong> to configure approvers.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {assignedSlots.map((slot: any) => (
                      <div key={slot.id} className="space-y-1">
                        <label className="text-xs text-secondary block">
                          {slot.slot_label} — <span className="text-white">{slot.executive_name}</span>
                          {!slot.executive_public_key && <span className="ml-2 text-amber-400">⚠️ No key pair</span>}
                        </label>
                        <input
                          type="password"
                          required
                          placeholder={`${slot.slot_label} private key...`}
                          value={multisigKeys[slot.id] || ''}
                          onChange={e => setMultisigKeys(prev => ({ ...prev, [slot.id]: e.target.value }))}
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-purple/50 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Step 6: Treasury */}
            {modalType === 'PENDING_TREASURY' && (
              <div className="space-y-4">
                <SignatoryBanner stepKey="PENDING_TREASURY" />
                <p className="text-sm text-secondary">Final bank transmission of funds to vendor account {selectedFund.bank_account}.</p>
                <div className="bg-black/40 border border-white/5 p-4 rounded-lg space-y-2 mb-4">
                  <div className="flex justify-between text-xs text-secondary">
                    <span>Vendor Requested Amount:</span>
                    <span className="font-mono text-white/90">₱ {selectedFund.requested_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-xs text-accent-red/80">
                    <span>Less: 10% Trust Retention:</span>
                    <span className="font-mono">- ₱ {(selectedFund.retention_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-xs text-accent-red/80 pb-2 border-b border-white/10">
                    <span>Less: Withholding Taxes:</span>
                    <span className="font-mono">- ₱ {(selectedFund.tax_deduction || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-accent-green pt-1">
                    <span>Final Authorized Dispersal:</span>
                    <span className="font-mono">₱ {(selectedFund.net_release_amount || (selectedFund.requested_amount - (selectedFund.retention_amount || 0) - (selectedFund.tax_deduction || 0))).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
                <Input label="Treasury Network TxID" id="tx" required value={txId} onChange={e => setTxId(e.target.value)} />
                <Input label="Bank Reference Code" id="ref" required value={bankRef} onChange={e => setBankRef(e.target.value)} />
                {getStepSignatory('PENDING_TREASURY')?.executive_id && (
                  <Input label="Treasury Officer Private Key" id="treasKey" type="password" required value={signatoryKey} onChange={e => setSignatoryKey(e.target.value)} placeholder="Paste private key..." />
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
              <Button type="button" variant="ghost" onClick={() => setModalType('')}>Cancel</Button>
              <Button type="submit" isLoading={isSubmitting} className="bg-accent-blue hover:bg-opacity-80 text-white">
                Authorize & Advance Phase
              </Button>
            </div>
          </form>
        )}
      </Modal>

    </div>
  );
}
