'use client';

import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, UserPlus, KeyRound } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';

export default function NewExecutivePage() {
  const router = useRouter();

  const [positions, setPositions] = useState<any[]>([]);
  const [committees, setCommittees] = useState<any[]>([]);

  const [exName, setExName] = useState('');
  const [exPosition, setExPosition] = useState('');
  const [exCommittee, setExCommittee] = useState('');
  const [exEmail, setExEmail] = useState('');
  const [exPhone, setExPhone] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [generatedPrivateKey, setGeneratedPrivateKey] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/positions').then(r => r.json()),
      fetch('/api/committees').then(r => r.json())
    ]).then(([posRes, comRes]) => {
      setPositions(posRes.positions || []);
      setCommittees(comRes.committees || []);
    });
  }, []);

  const handeSubmitExecutive = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!exName || !exPosition) {
      setError('Name and Position are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const body = {
        full_name: exName,
        position_id: exPosition,
        committee_id: exCommittee || null,
        email: exEmail,
        phone: exPhone
      };
      
      const res = await fetch('/api/executives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      
      const responseData = await res.json();
      if (responseData.privateKey) {
        setGeneratedPrivateKey(responseData.privateKey);
      } else {
        router.push('/settings');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <Link href="/settings" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Settings
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-blue/10 text-accent-blue">
            <UserPlus size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">Add Local Executive</h1>
            <p className="text-secondary text-sm">Create a cryptographic profile for a BAC Member, Mayor, or Dept Head.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        {generatedPrivateKey ? (
          <div className="p-6 bg-accent-warning/10 border border-accent-warning rounded-lg animate-fade-in">
            <h3 className="font-bold text-accent-warning flex items-center gap-2 mb-4">
              <KeyRound size={20} /> RSA KeyPair Generated Successfully!
            </h3>
            <p className="text-sm text-white/90 mb-4">
              The executive's Decentralized Identifier (DID) has been stored on-chain. 
              <strong> You must securely transmit the following Private Key to the executive immediately. </strong> 
              This is the ONLY time it will ever be displayed.
            </p>
            <div className="bg-black/50 p-4 rounded border border-white/10 mb-6 font-mono text-xs overflow-x-auto text-accent-cyan whitespace-pre">
              {generatedPrivateKey}
            </div>
            <Link href="/settings">
              <Button variant="primary" className="w-full">Acknowledge & Return</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handeSubmitExecutive} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <Input label="Full Name" id="exName" value={exName} onChange={e => setExName(e.target.value)} required />
              </div>
              
              <Select 
                label="Official Position" 
                id="exPosition" 
                value={exPosition} 
                onChange={e => setExPosition(e.target.value)} 
                options={[
                  { value: '', label: '— Select Position —' },
                  ...positions.map(p => ({ value: p.id, label: p.title }))
                ]} 
                required 
              />
              <Select 
                label="Committee Assignment (Optional)" 
                id="exCommittee" 
                value={exCommittee} 
                onChange={e => setExCommittee(e.target.value)} 
                options={[
                  { value: '', label: '— No Committee —' },
                  ...committees.map(c => ({ value: c.id, label: c.name }))
                ]} 
              />
              <Input type="email" label="Email Address" id="exEmail" value={exEmail} onChange={e => setExEmail(e.target.value)} />
              <Input type="tel" label="Phone Number" id="exPhone" value={exPhone} onChange={e => setExPhone(e.target.value)} />
            </div>

            <div className="p-4 bg-accent-cyan/10 border border-accent-cyan/20 rounded-lg">
              <p className="text-xs text-accent-cyan leading-relaxed mb-0">
                <strong>Cryptographic Notice:</strong> Unlike standard Users, Local Executives are issued 4096-bit RSA keys. 
                Upon submission, their Public Key is anchored to the Local Ledger. The Private Key will be rendered on the next screen 
                for offline dissemination.
              </p>
            </div>

            <div className="flex justify-end pt-4 border-t border-white/10">
              <Button type="submit" isLoading={isSubmitting} className="min-w-[150px]">Generate Keys & Save</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
