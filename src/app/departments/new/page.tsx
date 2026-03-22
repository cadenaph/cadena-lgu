'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Building2 } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';

export default function NewDepartmentPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [jurisdiction, setJurisdiction] = useState('LOCAL');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name) { setError('Department name is required.'); return; }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          jurisdiction,
          actor_id: 'SYSTEM'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create department');
      router.push('/departments');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <Link href="/departments" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Departments
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-blue/10 text-accent-blue">
            <Building2 size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">New Department</h1>
            <p className="text-sm text-secondary">Register a National or Local government department.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Department Name"
            id="name"
            placeholder="e.g. Department of Public Works"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <Select
            label="Jurisdiction"
            id="jurisdiction"
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            options={[
              { value: 'LOCAL', label: 'Local (Under LGU)' },
              { value: 'NATIONAL', label: 'National' },
            ]}
          />



          <div className="flex justify-end gap-4 pt-4 border-t border-white/5">
            <Link href="/budgets">
              <Button type="button" variant="ghost">Cancel</Button>
            </Link>
            <Button type="submit" isLoading={isSubmitting}>
              <Building2 size={16} /> Create Department
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
