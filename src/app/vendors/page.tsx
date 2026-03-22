'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';
import { Building2, Plus, RefreshCw, PenSquare, Trash2, CheckCircle2, Clock } from 'lucide-react';

interface Vendor {
  id: string;
  company_name: string;
  registration_number: string;
  did: string | null;
  public_key: string | null;
  vendor_type: 'Supplier' | 'Contractor' | 'Consultant';
  is_approved: boolean;
  created_at: string;
}

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const router = useRouter();

  const fetchVendors = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/vendors');
      if (res.ok) {
        const data = await res.json();
        setVendors(data.vendors);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  const handleApprove = async (id: string) => {
    if (!confirm('Are you sure you want to approve this vendor and generate their cryptographic keys?')) return;
    try {
      const res = await fetch('/api/vendors', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_approved: true, actor_id: 'LGU_ADMIN_STUB' })
      });
      if (res.ok) {
        const data = await res.json();
        sessionStorage.setItem('newVendorPrivateKey', data.privateKey);
        router.push(`/vendors/${id}/approved`);
      } else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this Vendor?')) return;
    try {
      const res = await fetch('/api/vendors', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, actor_id: 'LGU_ADMIN_STUB' })
      });
      if (res.ok) {
        fetchVendors();
      } else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const pendingCount = vendors.filter(v => !v.is_approved).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-outfit font-bold flex items-center gap-2">
            <Building2 className="text-accent-blue" />
            Vendor &amp; Contractor Management
          </h1>
          <p className="text-secondary mt-1 max-w-2xl">
            Register and manage vendors, contractors and suppliers participating in the LGUs procurement lifecycle. Verified
            vendors will receive Decentralized Identifiers (DIDs) via KYC Approval.
          </p>
          {pendingCount > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm font-medium">
              <Clock size={14} />
              {pendingCount} vendor{pendingCount !== 1 ? 's' : ''} pending approval
            </div>
          )}
        </div>
        <div className="flex gap-4">
          <Button variant="secondary" onClick={fetchVendors}>
            <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
          </Button>
          <Link href="/vendors/new">
            <Button className="flex items-center gap-2">
              <Plus size={18} /> Register Vendor
            </Button>
          </Link>
        </div>
      </div>
      <div className="glass-card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-white/5 border-b border-white/10">
              <th className="text-left p-4 text-muted font-medium text-sm">Company Name</th>
              <th className="text-left p-4 text-muted font-medium text-sm">Type</th>
              <th className="text-left p-4 text-muted font-medium text-sm">SEC/DTI Number</th>
              <th className="text-left p-4 text-muted font-medium text-sm">Status</th>
              <th className="text-left p-4 text-muted font-medium text-sm">DID Reference</th>
              <th className="text-right p-4 text-muted font-medium text-sm">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">Loading registry...</td>
              </tr>
            ) : vendors.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">No vendors found. Register one to begin.</td>
              </tr>
            ) : (
              vendors.map(vendor => (
                <tr key={vendor.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="p-4 font-medium text-white">{vendor.company_name}</td>
                  <td className="p-4 text-sm text-secondary">{vendor.vendor_type || 'Supplier'}</td>
                  <td className="p-4 font-mono text-sm text-secondary">{vendor.registration_number}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded text-xs font-medium border ${vendor.is_approved
                      ? 'bg-accent-green/10 border-accent-green text-accent-green'
                      : 'bg-accent-purple/10 border-accent-purple/30 text-accent-purple/70'
                      }`}>
                      {vendor.is_approved ? 'VERIFIED' : 'PENDING SEC/TAX'}
                    </span>
                  </td>
                  <td className="p-4">
                    {vendor.is_approved ? (
                      <span className="flex items-center gap-1 text-xs font-medium text-accent-cyan bg-accent-cyan/10 px-2 py-1 rounded border border-accent-cyan/30 w-fit" title={vendor.public_key || vendor.did || ''}>
                        <CheckCircle2 size={12} /> Verified KYC
                      </span>
                    ) : (
                      <span className="text-xs text-muted italic">Awaiting KYC</span>
                    )}
                  </td>
                  <td className="p-4 flex justify-end gap-2 items-center">
                    {!vendor.is_approved && (
                      <Button variant="primary" className="text-xs py-1.5 px-3 h-auto" onClick={() => handleApprove(vendor.id)}>
                        Approve
                      </Button>
                    )}
                    <Link href={`/vendors/${vendor.id}/edit`}>
                      <Button variant="secondary">
                        <PenSquare size={14} />
                      </Button>
                    </Link>
                    <button
                      className="px-3 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded border border-red-500/20 transition-colors"
                      onClick={() => handleDelete(vendor.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Editor Modal Removed - Now a dedicated page */}

    </div >
  );
}
