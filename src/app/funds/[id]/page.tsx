'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ShieldCheck, Download, ExternalLink, Calendar, Receipt } from 'lucide-react';
import { Button } from '@/components/ui';

export default function FundReleaseDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [fund, setFund] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // We can reuse the cleared endpoint or a specific history endpoint.
    // Since cleared endpoint loads all history, we can just fetch and filter.
    // For production, a dedicated GET /api/funds/:id could be better, but this works perfectly for the requested feature.
    fetch('/api/funds/cleared')
      .then(r => r.json())
      .then(d => {
        const found = (d.funds || []).find((f: any) => f.id === id);
        setFund(found);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, [id]);

  if (isLoading) {
    return (
      <div className="min-h-screen text-center py-24 text-muted flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-8 h-8 rounded-full border-2 border-t-accent-green mb-4 animate-spin"></div>
          Reconstructing Ledger Timeline...
        </div>
      </div>
    );
  }

  if (!fund) {
    return (
      <div className="min-h-screen text-center py-24 text-muted">
        Fund release record not found or has not been cleared yet.
        <div className="mt-6">
          <Button onClick={() => router.push('/funds')} variant="ghost">Return to Kanban</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in relative z-10 w-full max-w-5xl mx-auto pb-24">
      <Button 
        onClick={() => router.push('/funds')} 
        variant="ghost" 
        className="mb-4 text-secondary hover:text-white"
      >
        <ArrowLeft size={16} className="mr-2" /> Back to Disbursements Master Pipeline
      </Button>

      <div className="bg-[#111116] border border-white/10 rounded-2xl p-8 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent-green/5 blur-[80px] rounded-full pointer-events-none"></div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-6 border-b border-white/10 pb-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs uppercase font-mono tracking-wider bg-accent-green/20 text-accent-green border border-accent-green/30 px-3 py-1 rounded">
                <CheckCircle2 size={12} className="inline mr-1" />
                CLEARED
              </span>
              <span className="text-xs font-bold text-accent-cyan uppercase bg-white/5 px-3 py-1 rounded border border-white/10">
                {fund.tranche_type} TRANCHE ({fund.tranche_number})
              </span>
            </div>
            <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
              {fund.proc_title || 'Linked Procurement Project'}
            </h1>
            <p className="text-secondary font-mono text-sm flex items-center gap-2">
              Ref ID: {fund.id}
            </p>
          </div>

          <div className="text-right shrink-0 bg-black/40 p-5 rounded-xl border border-white/5">
            <p className="text-[10px] uppercase tracking-wider text-muted mb-1">Total Authorized Dispersal</p>
            <p className="text-3xl font-bold font-mono text-accent-green mb-3">
              ₱ {(fund.net_release_amount || fund.requested_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            {fund.retention_amount > 0 && (
              <p className="text-xs text-secondary font-mono mb-1">
                <span className="opacity-70">Retention (10%):</span> <span className="text-white">₱ {fund.retention_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </p>
            )}
            {fund.tax_deduction > 0 && (
              <p className="text-xs text-secondary font-mono">
                <span className="opacity-70">Withholding Tax:</span> <span className="text-white">₱ {fund.tax_deduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {/* Metadata */}
          <div className="space-y-4 text-sm bg-black/20 p-6 rounded-xl border border-white/5">
            <h3 className="font-bold text-lg mb-4 text-white/90">Transaction Context</h3>
            <div className="grid grid-cols-2 gap-y-4 gap-x-6">
              <div>
                <span className="text-muted block mb-1 text-xs">Contractor</span>
                <span className="font-mono text-accent-cyan break-all">{fund.vendor_id?.substring(0, 16)}...</span>
              </div>
              <div>
                <span className="text-muted block mb-1 text-xs">Destination Bank Account</span>
                <span className="font-mono">{fund.bank_account || 'N/A'}</span>
              </div>
              <div>
                <span className="text-muted block mb-1 text-xs">Accounting DV #</span>
                <span className="font-mono">{fund.accounting_voucher_id || 'N/A'}</span>
              </div>
              <div>
                <span className="text-muted block mb-1 text-xs">Treasury Network TxID</span>
                <span className="font-mono text-accent-purple break-all">{fund.treasury_tx_id || 'N/A'}</span>
              </div>
              <div>
                <span className="text-muted block mb-1 text-xs">Execution Date</span>
                <span className="font-mono">{new Date(fund.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Supported Documents */}
          <div className="space-y-4 text-sm bg-black/20 p-6 rounded-xl border border-white/5">
            <h3 className="font-bold text-lg mb-4 text-white/90">Chain of Custody Documents</h3>
            
            {fund.document_url ? (
              <div className="mt-4">
                <span className="text-muted block mb-2 text-xs">Vendor Billing Attachment</span>
                <a 
                  href={fund.document_url} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="flex items-center justify-between bg-white/5 hover:bg-white/10 border border-white/10 p-3 rounded-lg transition-colors group"
                >
                  <div className="flex items-center truncate pr-4">
                    <Receipt size={16} className="text-accent-cyan mr-3 shrink-0" />
                    <span className="font-mono text-xs truncate">Payment_Support_Document</span>
                  </div>
                  <Download size={14} className="text-secondary opacity-50 group-hover:opacity-100 shrink-0" />
                </a>
              </div>
            ) : (
              <p className="text-muted italic text-xs">No vendor document attachments were uploaded during the request phase.</p>
            )}

            <div className="mt-4">
              <span className="text-muted block mb-2 text-xs">Inspector Notes</span>
              <div className="bg-white/5 p-3 rounded-lg border border-white/10 text-xs italic">
                "{fund.inspection_findings || 'No physical inspection notes provided.'}"
              </div>
            </div>
          </div>
        </div>

        {/* Ledger Timeline */}
        <div>
          <h2 className="text-xl font-outfit font-bold mb-6 flex items-center">
            <ShieldCheck className="mr-2 text-accent-green" size={20} />
            Cryptographic Audit Timeline
          </h2>

          <div className="relative border-l border-white/10 ml-4 space-y-8 py-2">
            
            {/* Entry block - request */}
            <div className="relative pl-8">
              <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-accent-blue/50 ring-4 ring-[#111116]"></div>
              <p className="text-xs text-accent-blue font-bold mb-1 flex items-center gap-2">
                <Calendar size={12} />
                {new Date(fund.created_at).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}
              </p>
              <h4 className="text-lg font-outfit font-semibold text-white/90">Payment Requested</h4>
              <p className="text-xs text-muted mt-1 max-w-xl">
                Vendor initiated phase dispersal request. Anchor block created on the digital ledger awaiting BAC validation.
              </p>
            </div>

            {fund.history && fund.history.map((h: any, i: number) => {
               const statusMap: Record<string, string> = {
                  'PHASE_ADVANCED_PENDING_INSPECTION': 'BAC Secretariat Approved',
                  'PHASE_ADVANCED_PENDING_BUDGET': 'Engineering Inspection Passed',
                  'PHASE_ADVANCED_PENDING_ACCOUNTING': 'Budget & Retention Clearance',
                  'PHASE_ADVANCED_PENDING_APPROVAL': 'Accounting Verification',
                  'PHASE_ADVANCED_PENDING_TREASURY': 'Executive Multi-Signature Authorization',
                  'PHASE_ADVANCED_RELEASED': 'Treasury Dispersal Executed'
               };

               const colorsMap: Record<string, string> = {
                  'PHASE_ADVANCED_PENDING_INSPECTION': 'text-accent-blue',
                  'PHASE_ADVANCED_PENDING_BUDGET': 'text-accent-purple',
                  'PHASE_ADVANCED_PENDING_ACCOUNTING': 'text-accent-cyan',
                  'PHASE_ADVANCED_PENDING_APPROVAL': 'text-accent-cyan',
                  'PHASE_ADVANCED_PENDING_TREASURY': 'text-accent-green',
                  'PHASE_ADVANCED_RELEASED': 'text-accent-green'
               };

               const color = colorsMap[h.action_type] || 'text-white';
               const label = statusMap[h.action_type] || h.action_type.replace('PHASE_ADVANCED_', '');
               
               const signatures = [];
               if (h.payload.updateFields?.inspector_signature) signatures.push({ label: 'Engineering Inspector', hash: h.payload.updateFields.inspector_signature });
               if (h.payload.updateFields?.dept_head_signature) signatures.push({ label: 'Department Head', hash: h.payload.updateFields.dept_head_signature });
               if (h.payload.updateFields?.cfo_signature) signatures.push({ label: 'Provincial Accountant (CFO)', hash: h.payload.updateFields.cfo_signature });
               if (h.payload.updateFields?.agency_head_signature) signatures.push({ label: 'Local Chief Executive', hash: h.payload.updateFields.agency_head_signature });

               return (
                <div key={i} className="relative pl-8 group">
                  <div className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${color.replace('text-', 'bg-')}/50 ring-4 ring-[#111116] group-hover:bg-white transition-colors`}></div>
                  
                  <p className={`text-xs ${color} font-bold mb-1 flex items-center gap-2`}>
                    <Calendar size={12} />
                    {new Date(h.timestamp).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}
                  </p>
                  
                  <h4 className="text-lg font-outfit font-semibold text-white/90">{label}</h4>
                  
                  {h.payload.updateFields?.treasury_tx_id && (
                     <div className="mt-2 bg-accent-green/10 p-2 rounded border border-accent-green/20 inline-block">
                      <p className="text-[9px] uppercase tracking-wider text-accent-green/80 flex items-center gap-1 mb-0.5">
                        <CheckCircle2 size={10} /> Bank Transmission Verified
                      </p>
                      <p className="font-mono text-xs text-white/90">TX: {h.payload.updateFields.treasury_tx_id}</p>
                    </div>
                  )}
                </div>
               );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
