'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui';
import { CheckCircle2, ShieldCheck } from 'lucide-react';

export default function VendorApprovedPage() {
  const router = useRouter();
  const params = useParams();
  const vendorId = params.id as string;
  const [privateKey, setPrivateKey] = useState<string | null>(null);

  useEffect(() => {
    const key = sessionStorage.getItem('newVendorPrivateKey');
    if (!key) {
      // If accessed directly without the key in session storage, go back
      router.push('/vendors');
    } else {
      setPrivateKey(key);
    }
  }, [router]);

  const handleFinish = () => {
    sessionStorage.removeItem('newVendorPrivateKey');
    router.push('/vendors');
  };

  if (!privateKey) {
    return <div className="p-8 text-center text-muted">Loading secure payload...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in mt-12">
      <div className="glass-panel p-10 border border-accent-green/30 relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent-green/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="flex items-center gap-4 mb-8">
          <div className="bg-accent-green/20 p-4 rounded-full text-accent-green">
            <ShieldCheck size={48} />
          </div>
          <div>
            <h1 className="text-3xl font-outfit font-bold text-white mb-2">
              Vendor KYC Approved Successfully!
            </h1>
            <p className="text-secondary">
              Vendor ID <span className="font-mono text-xs bg-white/10 px-2 py-1 rounded">{vendorId}</span>
            </p>
          </div>
        </div>

        <div className="p-6 bg-black/40 rounded-xl border border-white/5 space-y-4 mb-8 relative z-10">
          <p className="text-base text-gray-300 leading-relaxed">
            The vendor has been cryptographically registered onto the local ledger. <br />
            <strong className="text-accent-warning">CRITICAL INSTRUCTION:</strong> Please securely transmit the following generated Private Key to the Vendor. This is the <em>only</em> time it will be explicitly shown. It is strictly required to cryptographically seal and submit future bidding packages. 
          </p>
          <p className="text-base text-gray-300 leading-relaxed">
            The public portion of this key pair has been saved as their Decentralized Identifier (DID) on the ledger.
          </p>
        </div>

        <div className="bg-[#0a0a0f] p-6 rounded-xl border border-accent-cyan/20 shadow-[0_0_20px_rgba(6,182,212,0.1)] relative group mb-8">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs uppercase tracking-wider text-accent-cyan font-bold flex items-center gap-2">
              <CheckCircle2 size={14} /> Generated Private Key (PEM)
            </span>
            <span className="text-[10px] text-muted">Never share this publicly</span>
          </div>
          <pre className="text-xs text-accent-cyan font-mono whitespace-pre-wrap break-all select-all leading-tight">
            {privateKey}
          </pre>
        </div>

        <div className="flex justify-end pt-6 border-t border-white/10 relative z-10">
          <Button onClick={handleFinish} className="bg-accent-green hover:bg-accent-green/80 text-black font-bold">
            I have securely copied the key
          </Button>
        </div>
      </div>
    </div>
  );
}
