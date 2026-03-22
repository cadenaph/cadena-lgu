'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, ArrowRight, ShieldAlert, Cpu } from 'lucide-react';
import { Button, StatusBadge } from '@/components/ui';

export default function LedgerPage() {
  const [blocks, setBlocks] = useState<any[]>([]);
  const [verificationResult, setVerificationResult] = useState<{ isValid: boolean; corruptBlockId?: number } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetch(`/api/ledger?page=${currentPage}`)
      .then(res => res.json())
      .then(data => {
        setBlocks(data.blocks || []);
        if (data.totalPages) setTotalPages(data.totalPages);
      });
  }, [currentPage]);

  const handleVerify = async () => {
    setIsVerifying(true);
    try {
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'VERIFY' })
      });
      const data = await res.json();
      setVerificationResult(data.validation);
    } catch (e) {
      console.error(e);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Immutable <span className="gradient-text">Audit Ledger</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            This internal block explorer visualizes the cryptographic chain of custody for every action performed on the platform.
          </p>
        </div>
        <div className="flex gap-4">
          <Button onClick={handleVerify} isLoading={isVerifying} className="bg-accent-purple hover:bg-accent-purple/80">
            <Cpu size={16} /> Re-Calculate Chain Integrity
          </Button>
        </div>
      </div>

      {/* Verification Banner */}
      {verificationResult && (
        <div className={`p-4 rounded-lg flex items-center gap-4 ${verificationResult.isValid ? 'bg-accent-green/10 border border-accent-green' : 'bg-accent-danger/10 border border-accent-danger'}`}>
          {verificationResult.isValid ? (
            <ShieldCheck size={28} className="text-accent-green" />
          ) : (
            <ShieldAlert size={28} className="text-accent-danger" />
          )}
          <div>
            <h3 className={`font-bold font-outfit ${verificationResult.isValid ? 'text-accent-green' : 'text-accent-danger'}`}>
              {verificationResult.isValid ? 'Ledger is Cryptographically Verified' : 'CRITICAL WARNING: Ledger Corruption Detected'}
            </h3>
            <p className="text-sm">
              {verificationResult.isValid
                ? 'All SHA-256 block hashes match their payloads. No data tampering detected.'
                : `Block ID #${verificationResult.corruptBlockId} has an invalid payload or mismatched previous hash indicating tampering.`}
            </p>
          </div>
        </div>
      )}

      {/* Block Explorer */}
      <div className="space-y-4">
        {blocks.map((block, index) => (
          <div key={block.id} className="glass-panel p-0 overflow-hidden flex flex-col md:flex-row">

            {/* Block Header / Action */}
            <div className="p-6 md:w-1/3 bg-white/5 border-b md:border-b-0 md:border-r border-white/5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="text-xs font-mono text-secondary bg-black/40 px-2 py-1 rounded">Block #{block.id}</span>
                  <span className="text-[10px] text-muted">{new Date(block.timestamp).toLocaleString()}</span>
                </div>
                <h3 className="text-xl font-bold font-outfit text-accent-cyan mb-2">{block.action_type.replace(/_/g, ' ')}</h3>
                <div className="flex items-center gap-2 mt-4">
                  <div className="w-6 h-6 rounded bg-accent-purple/20 flex items-center justify-center text-[10px] text-accent-purple font-bold">
                    ID
                  </div>
                  <span className="text-xs text-secondary font-mono">{block.actor_id.substring(0, 16)}...</span>
                </div>
              </div>
            </div>

            {/* Block Data & Hashes */}
            <div className="p-6 md:w-2/3 flex flex-col justify-center space-y-4">

              <div>
                <p className="text-[10px] text-secondary uppercase tracking-wider mb-1">Payload Data</p>
                <div className="bg-black/60 p-3 rounded text-xs font-mono text-gray-300 break-all border border-white/5">
                  {block.payload}
                </div>
              </div>

              {block.document_hash && (
                <div>
                  <p className="text-[10px] text-secondary uppercase tracking-wider mb-1 text-accent-green">Attached Document Hash</p>
                  <div className="flex items-center gap-2 text-xs font-mono text-accent-green">
                    <FileCheck2 size={14} /> {block.document_hash}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                <div>
                  <p className="text-[10px] text-secondary uppercase tracking-wider mb-1">Previous Hash Pointer</p>
                  <div className="bg-black/40 px-2 py-1 rounded text-[10px] font-mono text-muted break-all border border-dashed border-white/10">
                    {block.previous_hash}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-accent-cyan uppercase tracking-wider mb-1">Block SHA-256 Hash</p>
                  <div className="bg-accent-cyan/10 px-2 py-1 rounded text-[10px] font-mono text-accent-cyan break-all border border-accent-cyan/20">
                    {block.hash}
                  </div>
                </div>
              </div>

            </div>
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-8 pt-4 border-t border-white/10">
          <Button 
            variant="outline" 
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </Button>
          <span className="text-secondary text-sm font-mono">
            Page {currentPage} of {totalPages}
          </span>
          <Button 
            variant="outline" 
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

const FileCheck2 = ({ size, className }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><mpath d="m9 15 2 2 4-4" /></svg>
);
