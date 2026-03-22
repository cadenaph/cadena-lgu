'use client';

import { useState, useRef, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, ArrowLeft } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';

export default function NewProjectProposalPage() {
  const router = useRouter();
  const { user } = useAuth();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prDept, setPrDept] = useState('');
  const [prTitle, setPrTitle] = useState('');
  const [prPurpose, setPrPurpose] = useState('');
  const [prAmount, setPrAmount] = useState('');
  const [prFile, setPrFile] = useState<File | null>(null);

  const [departments, setDepartments] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/departments').then(res => res.json()),
      fetch('/api/budgets').then(res => res.json()),
      fetch('/api/purchase-requests').then(res => res.json())
    ]).then(([deptData, budgetData, prData]) => {
      setDepartments(deptData.departments || []);
      setBudgets(budgetData.budgets || []);
      setPurchaseRequests(prData.purchase_requests || []);
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setPrFile(e.target.files[0]);
    }
  };

  const submitPr = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    // Strict validations
    if (!prDept || !prTitle || !prPurpose || !prAmount) {
      setError('Please fill in all required fields.');
      return;
    }

    const requestedAmount = parseFloat(prAmount);
    if (isNaN(requestedAmount) || requestedAmount <= 0) {
      setError('Please enter a valid numeric amount greater than 0.');
      return;
    }

    // Budget Ceiling Validation Logic
    const deptBudget = budgets.find(b => b.department_id === prDept && b.status === 'APPROVED');

    if (!deptBudget) {
      setError('This department does not have an active Approved budget ceiling.');
      return;
    }

    // Tally existing commitments to find Available limit
    const existingDeptPrs = purchaseRequests.filter(pr => pr.department_id === prDept && pr.status !== 'REJECTED');
    const consumedAmount = existingDeptPrs.reduce((sum, pr) => sum + (pr.amount || 0), 0);
    const availableAmount = deptBudget.total_amount - consumedAmount;

    if (requestedAmount > availableAmount) {
      setError(`Insufficient Budget! Requested: ₱${requestedAmount.toLocaleString()}. Available: ₱${availableAmount.toLocaleString()}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('department_id', prDept);
      formData.append('title', prTitle);
      formData.append('purpose', prPurpose);
      formData.append('actor_id', user?.id || 'SYSTEM');
      formData.append('amount', prAmount);
      if (prFile) formData.append('document', prFile);

      const res = await fetch('/api/purchase-requests', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      router.push('/projects');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <Link href="/projects" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Proposals
      </Link>

      <div className="glass-panel p-8">
        <h1 className="text-2xl font-outfit font-bold mb-2">New Project Proposal</h1>
        <p className="text-secondary text-sm mb-8">Draft and submit a new Purchase Request (PR) for departmental projects.</p>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={submitPr} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Select
              label="Department"
              id="pr_dept"
              value={prDept}
              onChange={(e) => setPrDept(e.target.value)}
              options={[
                { value: '', label: '— Select Department —' },
                ...departments.map(d => ({ value: d.id, label: d.name }))
              ]}
            />
            <Input
              label="Project/Request Title"
              id="pr_title"
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              required
            />
            <Input
              label="Requested Amount (₱)"
              id="pr_amount"
              type="number"
              min="0"
              step="0.01"
              value={prAmount}
              onChange={(e) => setPrAmount(e.target.value)}
              required
            />
            <div className="md:col-span-1 border border-white/10 rounded-lg p-3 bg-black/20">
              <label className="block text-sm font-medium text-secondary mb-2">Supporting Document (PDF/Docx)</label>
              <div className="flex flex-col gap-2">
                <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} className="w-full">
                  <Upload size={16} /> {prFile ? 'Change File' : 'Upload Proposal Doc'}
                </Button>
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx" />
                {prFile && <span className="text-xs text-accent-cyan truncate text-center bg-accent-cyan/10 py-1 rounded">{prFile.name}</span>}
              </div>
            </div>
          </div>
          
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-secondary">Purpose / Justification</label>
            <textarea
              className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-accent-cyan transition-all custom-scrollbar resize-none"
              rows={4}
              value={prPurpose}
              onChange={(e) => setPrPurpose(e.target.value)}
              required
            />
          </div>
          
          <div className="flex justify-end pt-4 border-t border-white/10">
            <Button type="submit" isLoading={isSubmitting} className="min-w-[150px]">Submit Proposal</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
