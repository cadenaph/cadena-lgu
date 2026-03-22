'use client';

import { useState, useEffect } from 'react';
import { Lock, FileText, Upload, CheckCircle2, ChevronLeft, ShieldCheck } from 'lucide-react';
import { Button, Input, StatusBadge } from '@/components/ui';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

export default function SealBidPage() {
  const params = useParams();
  const router = useRouter();
  const procurementId = params?.id as string;

  const [procurement, setProcurement] = useState<any>(null);
  const [vendors, setVendors] = useState<any[]>([]);
  
  const [vendorId, setVendorId] = useState('');
  const [vendorToken, setVendorToken] = useState('');
  const [bidAmount, setBidAmount] = useState('');
  const [technicalFile, setTechnicalFile] = useState<File | null>(null);
  const [financialFile, setFinancialFile] = useState<File | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!procurementId) return;

    Promise.all([
      fetch(`/api/procurements/${procurementId}`).then(res => res.json()),
      fetch('/api/vendors').then(res => res.json())
    ])
      .then(([procData, vendorData]) => {
        if (procData.procurement) {
          setProcurement(procData.procurement);
        }
        setVendors((vendorData.vendors || []).filter((v: any) => v.is_approved));
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [procurementId]);

  const generateFileHash = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const submitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorId || !vendorToken || !bidAmount || !procurement || !technicalFile || !financialFile) {
      alert('Please fill out all required bid fields and attach mandatory documents.');
      return;
    }

    if (parseFloat(bidAmount) > procurement.abc) {
      alert('Error: Bid amount exceeds the Approved Budget for the Contract (ABC).');
      return;
    }

    setIsSubmitting(true);
    try {
      const technicalHash = await generateFileHash(technicalFile);
      const financialHash = await generateFileHash(financialFile);

      // Upload Technical Document
      const techData = new FormData();
      techData.append('file', technicalFile);
      techData.append('hash', technicalHash);
      const techUploadRes = await fetch('/api/upload', { method: 'POST', body: techData });
      if (!techUploadRes.ok) throw new Error('Technical PDF upload failed');

      // Upload Financial Document
      const finData = new FormData();
      finData.append('file', financialFile);
      finData.append('hash', financialHash);
      const finUploadRes = await fetch('/api/upload', { method: 'POST', body: finData });
      if (!finUploadRes.ok) throw new Error('Financial PDF upload failed');

      const res = await fetch('/api/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procurement_id: procurement.id,
          vendor_id: vendorId,
          amount: parseFloat(bidAmount),
          technical_proposal_hash: technicalHash,
          financial_proposal_hash: financialHash,
          actor_id: vendorId,
          vendor_private_key: vendorToken
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      alert('Bid Successfully Sealed and Submitted to the Ledger!');
      router.push('/public');
    } catch (err: any) {
      alert(`Submission Failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-12 text-center text-muted">Retrieving cryptographic project data...</div>;
  }

  if (!procurement) {
    return <div className="p-12 text-center text-accent-danger font-semibold">Error: Procurement Record Not Found</div>;
  }

  return (
    <div className="max-w-4xl mx-auto py-12 animate-fade-in space-y-8">
      
      <div className="flex items-center gap-4 border-b border-white/10 pb-6">
        <Link href="/public">
          <Button variant="ghost" className="px-3 hover:bg-white/5 border border-white/10">
            <ChevronLeft size={16} /> Back to Public Web
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-outfit font-extrabold tracking-tight flex items-center gap-3">
            <Lock size={28} className="text-accent-blue" />
            Seal Cryptographic Bid
          </h1>
          <p className="text-secondary text-sm mt-1 flex gap-2 items-center font-mono">
            <StatusBadge status={procurement.status} /> {procurement.id}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Rules & Project Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel p-6 border-accent-blue/20">
            <h2 className="text-lg font-outfit font-bold mb-4">{procurement.title}</h2>
            
            <div className="space-y-4">
              <div className="p-4 bg-accent-blue/10 border border-accent-blue/20 rounded-lg">
                <p className="text-[10px] font-semibold text-accent-blue uppercase tracking-wider mb-1">Target Approved Budget (ABC)</p>
                <p className="font-mono text-xl md:text-2xl text-white font-bold tracking-tight">₱ {procurement.abc.toLocaleString()}</p>
                <div className="text-xs text-secondary mt-1 max-w-full truncate">{procurement.funding_source}</div>
              </div>

              <div className="bg-black/30 p-4 rounded border border-white/10">
                <h3 className="font-semibold text-sm mb-3 text-muted uppercase tracking-wider">Immutable Rules of Engagement</h3>
                <ul className="space-y-3 text-xs text-secondary list-disc pl-4 marker:text-accent-cyan">
                  <li>Any bid exceeding the ABC above will trigger an undeniable automated rejection on the smart contract layer.</li>
                  <li>Digital documents must be converted into deterministic SHA-256 hashes locally on this machine to ensure your privacy. We store the hash and persist your file.</li>
                  <li>Your physical documents cannot be altered or re-uploaded once the submission executes. Modification invalidates the mathematical checksum hash.</li>
                  <li>The cryptographic seal generated by your Private Key acts as a non-repudiable legal signature equivalent. Do not expose your Key.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Actuation Form */}
        <div className="lg:col-span-7">
          <div className="glass-panel p-6 md:p-8">
            <form onSubmit={submitBid} className="space-y-6">
              
              <div>
                <label className="block text-sm font-medium text-secondary mb-2 uppercase tracking-wider text-[11px]">Authorized Bidding Identity</label>
                <select
                  className="w-full bg-black/40 border border-white/10 rounded-lg p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-accent-cyan transition-shadow hover:border-white/20 cursor-pointer text-sm"
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  required
                >
                  <option value="" disabled>— Select your KYC Verified Company Alias —</option>
                  {vendors.map(v => (
                    <option key={v.id} value={v.id}>{v.company_name} ({v.vendor_type})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-secondary mb-2 uppercase tracking-wider text-[11px] flex items-center justify-between">
                  <span>Cryptographic Key Authority</span>
                  <ShieldCheck size={14} className="text-accent-cyan" />
                </label>
                <textarea
                  id="bid_key"
                  className="w-full px-4 py-3 bg-black/60 border border-white/10 rounded-lg text-xs font-mono text-accent-purple transition-all focus:outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/20 placeholder-gray-600 custom-scrollbar shadow-inner"
                  rows={4}
                  placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                  value={vendorToken}
                  onChange={(e) => setVendorToken(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-secondary mb-2 uppercase tracking-wider text-[11px]">Financial Actuation (₱)</label>
                <Input
                  className="text-lg py-6 bg-black/40 border-white/10 font-mono tracking-widest placeholder:text-muted placeholder:font-sans placeholder:tracking-normal w-full"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="e.g. 14500000"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-4 pt-2">
                <label className="block font-medium text-secondary mb-1 uppercase tracking-wider text-[11px]">Mandatory Digital Evidence</label>

                <div className="group relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/10 p-4 rounded-lg bg-black/40 hover:bg-white/5 hover:border-accent-cyan/40 transition-all border-dashed">
                  <div>
                    <span className="text-sm text-white font-medium flex items-center gap-2">
                      <FileText size={16} className="text-accent-cyan" /> Technical Blueprint
                    </span>
                    <p className="text-[10px] text-muted mt-1 leading-relaxed">System architecture, BOMs, methodology, execution plan.</p>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setTechnicalFile(e.target.files?.[0] || null)}
                    required
                    className="text-[11px] text-secondary file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-[11px] file:uppercase file:tracking-wider file:font-semibold file:bg-white/10 file:text-white file:cursor-pointer hover:file:bg-accent-cyan/20 hover:file:text-accent-cyan transition-all w-full md:w-auto overflow-hidden"
                  />
                </div>

                <div className="group relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-white/10 p-4 rounded-lg bg-black/40 hover:bg-white/5 hover:border-accent-green/40 transition-all border-dashed">
                  <div>
                    <span className="text-sm text-white font-medium flex items-center gap-2">
                      <FileText size={16} className="text-accent-green" /> Financial Blueprint
                    </span>
                    <p className="text-[10px] text-muted mt-1 leading-relaxed">Line-item budgeting, tranches, bonds, markup.</p>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.xls,.xlsx"
                    onChange={(e) => setFinancialFile(e.target.files?.[0] || null)}
                    required
                    className="text-[11px] text-secondary file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-[11px] file:uppercase file:tracking-wider file:font-semibold file:bg-white/10 file:text-white file:cursor-pointer hover:file:bg-accent-green/20 hover:file:text-accent-green transition-all w-full md:w-auto overflow-hidden"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-white/10">
                <Button type="submit" className="w-full text-base py-6 bg-accent-blue hover:bg-accent-blue/80 text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all font-bold gap-2" isLoading={isSubmitting}>
                  <CheckCircle2 size={18} /> Sign & Broadcast to Matrix
                </Button>
              </div>

            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
