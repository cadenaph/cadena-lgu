'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Building2 } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

export default function NewVendorPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [companyName, setCompanyName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [vendorType, setVendorType] = useState('Supplier');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submitVendor = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!companyName || !regNumber) {
      setError('Company Name and Registration/TIN are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = { 
        user_id: 'SYSTEM_GENERATED_' + Date.now(), 
        company_name: companyName, 
        registration_number: regNumber, 
        vendor_type: vendorType, 
        actor_id: user?.id || 'LGU_ADMIN_STUB'
      };

      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      router.push('/vendors');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <Link href="/vendors" className="inline-flex items-center gap-2 text-sm text-secondary hover:text-white transition-colors mb-8">
        <ArrowLeft size={16} /> Back to Vendors Directory
      </Link>

      <div className="glass-panel p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 rounded-xl bg-accent-purple/10 text-accent-purple">
            <Building2 size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-outfit font-bold">Register Vendor</h1>
            <p className="text-secondary text-sm">Add a new supplier, contractor, or consultant to the system.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={submitVendor} className="space-y-5">
          <div className="space-y-4">
            <Input 
              label="Company Legal Name" 
              id="v_name" 
              value={companyName} 
              onChange={e => setCompanyName(e.target.value)} 
              required 
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input 
                label="SEC / DTI / TIN Registration" 
                id="v_reg" 
                value={regNumber} 
                onChange={e => setRegNumber(e.target.value)} 
                required 
              />
              <div className="flex flex-col gap-1">
                <label className="block text-sm text-secondary mb-1">Vendor Type</label>
                <div className="bg-white/5 border border-white/10 rounded-lg pr-3">
                  <select
                    className="w-full bg-transparent p-3 text-white focus:outline-none appearance-none"
                    value={vendorType}
                    onChange={(e) => setVendorType(e.target.value)}
                  >
                    <option value="Supplier" className="bg-gray-900">Supplier</option>
                    <option value="Contractor" className="bg-gray-900">Contractor</option>
                    <option value="Consultant" className="bg-gray-900">Consultant</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
          
          <div className="p-4 bg-accent-cyan/10 border border-accent-cyan/20 rounded-lg mt-6">
            <p className="text-xs text-accent-cyan leading-relaxed">
              <strong>Next Steps:</strong> Once registered, this vendor will remain in a "Pending SEC/TAX" status. You must verify their physical KYC documents before generating their cryptographic Decentralized Identifier (DID) and allowing them to submit sealed bids.
            </p>
          </div>

          <div className="flex justify-end pt-4 border-t border-white/10">
            <Button type="submit" variant="primary" isLoading={isSubmitting} className="min-w-[150px]">
              Confirm Registration
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
