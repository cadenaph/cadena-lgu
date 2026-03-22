'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Building2, Wallet, FileText, UploadCloud, ArrowLeft, Factory, Coins } from 'lucide-react';
import { Button, Input } from '@/components/ui';

export default function VendorPaymentRequestPage() {
  const router = useRouter();
  const params = useParams();
  const contractId = params.contractId as string;
  const vendorIdStr = typeof window !== 'undefined' ? localStorage.getItem('vendor_id') || '' : '';

  const [contract, setContract] = useState<any>(null);
  const [vendor, setVendor] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    tranche_type: 'MILESTONE',
    completion_percentage: '',
    bank_account: '',
    invoice_number: '',
    remarks: ''
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    // If we somehow lost the vendor context, boot them back.
    if (!vendorIdStr) {
      router.push('/vendor-portal');
      return;
    }

    Promise.all([
      fetch(`/api/vendors/${vendorIdStr}/contracts`).then(r => r.json()),
      fetch('/api/vendors').then(r => r.json())
    ]).then(([contractsData, vendorsData]) => {
      
      const foundContract = contractsData.contracts?.find((c: any) => c.id === contractId);
      if (foundContract) {
        // Hydrate contract with its specific funds
        foundContract.funds = contractsData.funds?.filter((f: any) => f.procurement_id === contractId) || [];
        setContract(foundContract);

        const isMilestoneDone = foundContract.funds.some((f: any) => f.tranche_type === 'MILESTONE' && f.status === 'RELEASED');
        const isCompletionDone = foundContract.funds.some((f: any) => f.tranche_type === 'COMPLETION' && f.status === 'RELEASED');

        const availableType = ['MILESTONE', 'COMPLETION', 'RETENTION_RELEASE'].find(
          t => {
            if (t === 'MILESTONE') return !foundContract.funds.some((f: any) => f.tranche_type === 'MILESTONE');
            if (t === 'COMPLETION') return isMilestoneDone && !foundContract.funds.some((f: any) => f.tranche_type === 'COMPLETION');
            if (t === 'RETENTION_RELEASE') return isCompletionDone && !foundContract.funds.some((f: any) => f.tranche_type === 'RETENTION_RELEASE');
            return false;
          }
        );
        if (availableType) {
          setFormData(prev => ({ ...prev, tranche_type: availableType }));
        }
      }

      const foundVendor = vendorsData.vendors?.find((v: any) => v.id === vendorIdStr);
      setVendor(foundVendor);
      
      setIsLoading(false);
    });
  }, [contractId, vendorIdStr, router]);

  const submitPaymentRequest = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const submitData = new FormData();
      submitData.append('procurement_id', contractId);
      submitData.append('vendor_id', vendorIdStr);
      
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== '') submitData.append(key, value);
      });
      
      if (selectedFile) {
        submitData.append('document', selectedFile);
      }

      const res = await fetch('/api/funds/request', {
        method: 'POST',
        body: submitData
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to submit Payment Request');
      }

      alert('Payment Request submitted successfully to the BAC Secretariat.');
      router.push('/vendor-portal');
    } catch (err: any) {
      alert(err.message);
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white"><div className="w-8 h-8 rounded-full border-2 border-accent-purple border-t-transparent animate-spin"/></div>;
  if (!contract) return <div className="min-h-screen bg-[#0a0a0f] text-white p-10"><p>Contract lookup failed or unauthorized.</p></div>;

  const funds = (contract.funds || []) as any[];
  const isMilestoneDone = funds.some(f => f.tranche_type === 'MILESTONE' && f.status === 'RELEASED');
  const isComplete = funds.some(f => f.tranche_type === 'COMPLETION' && f.status === 'RELEASED');

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-20 left-10 w-96 h-96 bg-accent-purple/10 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative z-10 max-w-4xl mx-auto pt-16 px-6">
        <div className="mb-8">
          <Button variant="ghost" className="mb-6 -ml-4" onClick={() => router.push('/vendor-portal')}>
            <ArrowLeft size={16} className="mr-2" /> Back to Dashboard
          </Button>
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-accent-blue/20 border border-accent-blue/50 flex items-center justify-center">
              <UploadCloud size={24} className="text-accent-blue" />
            </div>
            <div>
              <h1 className="text-3xl font-outfit font-bold tracking-tight">Submit Payment Request</h1>
              <p className="text-secondary mt-1">Disbursement Pipeline Request for Contract: <span className="text-white font-mono">{contract.title}</span></p>
            </div>
          </div>
        </div>

        <div className="glass-card p-8">
          <form onSubmit={submitPaymentRequest} className="space-y-8">
            <div className="bg-accent-blue/10 border border-accent-blue/30 p-5 rounded-xl text-sm flex gap-4 items-start">
              <FileText className="text-accent-blue shrink-0 mt-0.5" size={20} />
              <div>
                <strong className="block mb-1 text-accent-blue font-outfit text-base">Workflow Trigger Notice</strong> 
                <p className="text-white/80 leading-relaxed">Submitting this request will anchor your payload cryptographically and initiate the strict 8-step LGU approval chain (BAC → Engineering → Budget → Accounting → Approving Authority → Treasury).</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs uppercase text-secondary font-semibold mb-2">Tranche Classification</label>
                <select 
                  className="w-full bg-[#111116] border border-white/10 rounded-lg p-3.5 text-sm text-white focus:border-accent-purple focus:ring-1 focus:ring-accent-purple outline-none transition-all disabled:opacity-50"
                  value={formData.tranche_type} 
                  onChange={e => setFormData({...formData, tranche_type: e.target.value})}
                  title="Tranche Phase Type"
                >
                  <option value="MILESTONE" disabled={funds.some(f => f.tranche_type === 'MILESTONE')}>Progress Milestone (Max 50%)</option>
                  <option value="COMPLETION" disabled={!isMilestoneDone || funds.some(f => f.tranche_type === 'COMPLETION')}>Final Completion (35%)</option>
                  {isComplete && (
                    <option value="RETENTION_RELEASE" disabled={funds.some(f => f.tranche_type === 'RETENTION_RELEASE')} className="text-accent-purple font-semibold bg-accent-purple/20">Claim Retention Security (10%)</option>
                  )}
                </select>
                {formData.tranche_type === 'RETENTION_RELEASE' && (
                  <p className="text-[10px] text-accent-purple mt-2">✨ Contract Completion unlocked retention release mapping.</p>
                )}
              </div>

              <Input 
                title="% Physical Accomplishment"
                label="% Work Accomplished" 
                id="completion_percentage" 
                type="number" 
                min="0" max="100" 
                required 
                value={formData.completion_percentage} 
                onChange={e => setFormData({...formData, completion_percentage: e.target.value})} 
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input 
                label="Bank Routing / Account Hash" 
                id="bank_account" 
                required 
                placeholder="LBP-####-XXXXXX"
                value={formData.bank_account} 
                onChange={e => setFormData({...formData, bank_account: e.target.value})} 
              />
              <Input 
                label="Contractor Invoice Ref #" 
                id="invoice_number" 
                required 
                value={formData.invoice_number} 
                onChange={e => setFormData({...formData, invoice_number: e.target.value})} 
              />
            </div>

            <div>
              <label className="block text-xs uppercase text-secondary font-semibold mb-2">Contractor Remarks</label>
              <textarea 
                title="Remarks"
                className="w-full bg-[#111116] border border-white/10 rounded-lg p-4 text-sm text-white resize-none focus:border-accent-purple focus:ring-1 focus:ring-accent-purple outline-none transition-all"
                rows={4} 
                required 
                placeholder="Summary of works accomplished under this billing cycle..."
                value={formData.remarks} 
                onChange={e => setFormData({...formData, remarks: e.target.value})} 
              />
            </div>

            <div className="p-6 border-2 border-dashed border-white/10 rounded-xl bg-black/40 text-center flex flex-col items-center hover:bg-white/5 transition-colors group cursor-pointer" onClick={() => document.getElementById('file-upload')?.click()}>
              <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <UploadCloud size={24} className="text-secondary group-hover:text-accent-cyan transition-colors" />
              </div>
              <p className="text-sm font-semibold text-white mb-1">Upload Supporting Documents</p>
              <p className="text-[11px] text-muted mb-4">(Insp. Request, Photos, CAD As-Builts)</p>
              
              <input 
                id="file-upload"
                type="file" 
                accept=".pdf,.doc,.docx,.jpg,.png"
                className="text-xs text-accent-cyan font-mono cursor-pointer file:hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
              {selectedFile ? (
                <div className="text-xs px-3 py-1.5 bg-accent-cyan/20 text-accent-cyan rounded-full border border-accent-cyan/30">
                  {selectedFile.name}
                </div>
              ) : (
                <span className="text-xs font-semibold px-4 py-2 bg-white/5 rounded-full border border-white/10 text-white/70">Select File</span>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t border-white/10">
              <Button type="button" variant="ghost" onClick={() => router.push('/vendor-portal')}>Cancel</Button>
              <Button type="submit" isLoading={isSubmitting} className="bg-accent-green hover:bg-opacity-80 text-black font-bold px-8">
                Anchor Request on Ledger
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
