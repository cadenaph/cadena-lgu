'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Users, ArrowLeft, KeyRound } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';

export default function NewUserPage() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [role, setRole] = useState('LOCAL_EXECUTIVE');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email && !mobile) {
      setError('At least an email address or mobile number is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, role, email, mobile })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      router.push('/users');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <Link href="/users" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to User Management
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-blue/10 text-accent-blue">
            <Users size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">Create New User</h1>
            <p className="text-secondary text-sm">Provision a new cryptographic account for the LGU environment.</p>
          </div>
        </div>
        
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Full Name" id="name" value={name} onChange={e => setName(e.target.value)} required />
            <Select 
              label="Role Category" 
              id="role" 
              value={role} 
              onChange={e => setRole(e.target.value)} 
              options={[
                { value: 'ADMIN', label: 'System Admin' },
                { value: 'LGU_ADMIN', label: 'LGU Administrator' },
                { value: 'LOCAL_EXECUTIVE', label: 'Local Executive (Mayor/BAC)' },
                { value: 'AUDITOR', label: 'COA / Auditor' },
              ]} 
            />
            <div className="space-y-1">
              <Input type="email" label="Email Address" id="email" value={email} onChange={e => setEmail(e.target.value)} />
              <p className="text-[10px] text-secondary">Optional if mobile is provided.</p>
            </div>
            <div className="space-y-1">
              <Input type="tel" label="Mobile Number" id="mobile" value={mobile} onChange={e => setMobile(e.target.value)} />
              <p className="text-[10px] text-secondary">Optional if email is provided.</p>
            </div>
          </div>

          <div className="p-4 bg-accent-warning/10 border border-accent-warning/20 rounded-lg flex items-start gap-3 mt-6">
            <KeyRound size={18} className="text-accent-warning shrink-0 mt-0.5" />
            <p className="text-xs text-accent-warning/90 leading-relaxed">
              New users are automatically assigned the default initialization password <strong>changeme123</strong>. They will be forced to update it to a secure string upon their first login to establish their credentials.
            </p>
          </div>

          <div className="flex justify-end pt-4 border-t border-white/10">
              <Button type="submit" isLoading={isSubmitting} className="min-w-[150px]">Save User</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
