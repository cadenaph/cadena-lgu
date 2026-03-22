'use client';

import { useState, useEffect, useRef, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Wallet, Upload, X, FileText } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';

export default function ProposeBudgetPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [departmentId, setDepartmentId] = useState('');
  const [fiscalYear, setFiscalYear] = useState(new Date().getFullYear().toString());
  const [totalAmount, setTotalAmount] = useState('');
  const [votesRequired, setVotesRequired] = useState('3');
  const [departments, setDepartments] = useState<any[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {

    fetch('/api/departments')
      .then(res => res.json())
      .then(data => setDepartments(data.departments || []));
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setFiles(prev => [...prev, ...newFiles]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!departmentId) { setError('Please select a department.'); return; }
    if (!totalAmount || Number(totalAmount) <= 0) { setError('Please enter a valid budget amount.'); return; }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('department_id', departmentId);
      formData.append('fiscal_year', fiscalYear);
      formData.append('total_amount', totalAmount);
      formData.append('votes_required', votesRequired);
      formData.append('actor_id', 'SYSTEM');

      for (const file of files) {
        formData.append('attachments', file);
      }

      const res = await fetch('/api/budgets/propose', {
        method: 'POST',
        body: formData // No Content-Type header - browser sets it with boundary
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to propose budget');
      router.push('/budgets');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => {
    const year = (currentYear - 1 + i).toString();
    return { value: year, label: `FY ${year}` };
  });

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <Link href="/budgets" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Departments & Budget
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-cyan/10 text-accent-cyan">
            <Wallet size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">Propose Budget</h1>
            <p className="text-sm text-secondary">Submit a new budget proposal for Executive Voting.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
            <Select
              label="Agency / Department"
              id="department_id"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              options={[
                { value: '', label: '— Select a Department —' },
                ...departments.map(d => ({ value: d.id, label: `${d.name} (${d.jurisdiction})` }))
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Fiscal Year"
              id="fiscal_year"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              options={yearOptions}
            />

            <Select
              label="Votes Required for Approval"
              id="votes_required"
              value={votesRequired}
              onChange={(e) => setVotesRequired(e.target.value)}
              options={[
                { value: '1', label: '1 Vote' },
                { value: '2', label: '2 Votes' },
                { value: '3', label: '3 Votes (Default)' },
                { value: '5', label: '5 Votes' },
                { value: '7', label: '7 Votes' },
              ]}
            />
          </div>

          <Input
            label="Total Budget Amount (₱)"
            id="total_amount"
            type="number"
            placeholder="e.g. 50000000"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            min="1"
            required
          />

          {/* File Upload Section */}
          <div>
            <label className="block text-sm font-medium text-secondary mb-2">
              Attachments (Supporting Documents)
            </label>
            <div
              className="border-2 border-dashed border-white/10 rounded-lg p-6 text-center cursor-pointer hover:border-accent-cyan/40 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={28} className="mx-auto mb-2 text-muted" />
              <p className="text-sm text-secondary">Click to attach files</p>
              <p className="text-xs text-muted mt-1">PDF, DOCX, XLSX, Images — each file will be SHA-256 hashed</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileChange}
              className="hidden"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.csv"
            />

            {files.length > 0 && (
              <div className="mt-3 space-y-2">
                {files.map((file, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-black/40 rounded border border-white/5">
                    <div className="flex items-center gap-3">
                      <FileText size={16} className="text-accent-cyan" />
                      <div>
                        <p className="text-sm font-medium">{file.name}</p>
                        <p className="text-[10px] text-muted">{formatFileSize(file.size)} • {file.type || 'unknown'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="p-1 text-muted hover:text-accent-danger transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 bg-white/5 rounded-lg border border-white/10 text-xs text-secondary">
            <p><strong className="text-accent-cyan">Note:</strong> Once submitted, the budget will be in <strong>PROPOSED</strong> status. It requires <strong>{votesRequired} executive vote(s)</strong> before it is automatically allocated. All attached documents are cryptographically hashed and sealed on the immutable ledger.</p>
          </div>

          <div className="flex justify-end gap-4 pt-4 border-t border-white/5">
            <Link href="/budgets">
              <Button type="button" variant="ghost">Cancel</Button>
            </Link>
            <Button type="submit" isLoading={isSubmitting}>
              <Wallet size={16} /> Submit Proposal
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
