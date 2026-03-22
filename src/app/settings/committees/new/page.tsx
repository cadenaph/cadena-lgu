'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Users } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

export default function NewCommitteePage() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handeSubmitCommittee = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!cName) {
      setError('Committee Name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/committees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cName, description: cDesc })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      
      router.push('/settings');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <Link href="/settings" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Settings
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-blue/10 text-accent-blue">
            <Users size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">Add Committee</h1>
            <p className="text-secondary text-sm">Create a new committee grouping for local executives.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handeSubmitCommittee} className="space-y-6">
          <Input 
            label="Committee Name" 
            id="c_name" 
            value={cName} 
            onChange={(e) => setCName(e.target.value)} 
            required 
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-secondary">Description</label>
            <textarea
              className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-accent-cyan transition-all custom-scrollbar resize-none"
              rows={3}
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
            />
          </div>
          <div className="flex justify-end pt-4 border-t border-white/10">
            <Button type="submit" isLoading={isSubmitting} className="min-w-[150px]">Save Committee</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
