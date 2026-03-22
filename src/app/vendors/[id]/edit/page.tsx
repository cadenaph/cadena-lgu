'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Building2, ArrowLeft } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';

export default function EditVendorPage() {
  const router = useRouter();
  const params = useParams();
  const vendorId = params.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [companyName, setCompanyName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [vendorType, setVendorType] = useState('Supplier');

  useEffect(() => {
    fetch('/api/vendors')
      .then(res => res.json())
      .then(data => {
        const vendor = data.vendors?.find((v: any) => v.id === vendorId);
        if (vendor) {
          setCompanyName(vendor.company_name);
          setRegNumber(vendor.registration_number);
          setVendorType(vendor.vendor_type || 'Supplier');
        } else {
          router.push('/vendors');
        }
        setIsLoading(false);
      })
      .catch(() => router.push('/vendors'));
  }, [vendorId, router]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !regNumber) return;
    
    setIsSubmitting(true);
    try {
      const payload = { id: vendorId, company_name: companyName, registration_number: regNumber, vendor_type: vendorType, actor_id: 'LGU_ADMIN_STUB' };

      const res = await fetch('/api/vendors', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        router.push('/vendors');
      } else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
        setIsSubmitting(false);
      }
    } catch (e: any) { 
      alert(e.message);
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center text-white"><div className="w-8 h-8 rounded-full border-2 border-accent-purple border-t-transparent animate-spin"/></div>;

  return (
    <div className="space-y-8 animate-fade-in max-w-3xl mx-auto pt-8">
      <div className="mb-8">
        <Button variant="ghost" className="mb-6 -ml-4" onClick={() => router.push('/vendors')}>
          <ArrowLeft size={16} className="mr-2" /> Back to Vendor Registry
        </Button>
        
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-accent-blue/20 border border-accent-blue/50 flex items-center justify-center">
            <Building2 size={24} className="text-accent-blue" />
          </div>
          <div>
            <h1 className="text-3xl font-outfit font-bold tracking-tight">Edit Vendor Profile</h1>
            <p className="text-secondary mt-1">Modify supplier/contractor metadata in the registry.</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-8">
        <form onSubmit={handleEditSubmit} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-secondary uppercase font-semibold mb-2">Company Name</label>
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Acme Construction Corp."
                required
              />
            </div>
            
            <div>
              <label className="block text-sm text-secondary uppercase font-semibold mb-2">Vendor Type</label>
              <Select
                value={vendorType}
                onChange={(e) => setVendorType(e.target.value)}
                options={[
                  { value: 'Supplier', label: 'Supplier' },
                  { value: 'Contractor', label: 'Contractor' },
                  { value: 'Consultant', label: 'Consultant' }
                ]}
                required
              />
            </div>

            <div>
              <label className="block text-sm text-secondary uppercase font-semibold mb-2">SEC / DTI Registration Number</label>
              <Input
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="e.g. SEC-2026-X8911"
                required
              />
            </div>
          </div>

          <div className="flex gap-4 pt-6 mt-6 border-t border-white/10">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => router.push('/vendors')}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" isLoading={isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
