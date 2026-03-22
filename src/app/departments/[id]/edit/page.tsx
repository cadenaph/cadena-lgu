'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Building2, ArrowLeft } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';

export default function EditDepartmentPage() {
  const router = useRouter();
  const params = useParams();
  const departmentId = params.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [editName, setEditName] = useState('');
  const [editJurisdiction, setEditJurisdiction] = useState('LOCAL');

  useEffect(() => {
    fetch('/api/departments')
      .then(res => res.json())
      .then(data => {
        const dept = data.departments?.find((d: any) => d.id === departmentId);
        if (dept) {
          setEditName(dept.name);
          setEditJurisdiction(dept.jurisdiction);
        } else {
          router.push('/departments');
        }
        setIsLoading(false);
      })
      .catch(() => router.push('/departments'));
  }, [departmentId, router]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName) return;
    
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/departments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: departmentId, name: editName, jurisdiction: editJurisdiction, actor_id: 'SYSTEM' })
      });
      if (res.ok) {
        router.push('/departments');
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
        <Button variant="ghost" className="mb-6 -ml-4" onClick={() => router.push('/departments')}>
          <ArrowLeft size={16} className="mr-2" /> Back to Departments
        </Button>
        
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-accent-blue/20 border border-accent-blue/50 flex items-center justify-center">
            <Building2 size={24} className="text-accent-blue" />
          </div>
          <div>
            <h1 className="text-3xl font-outfit font-bold tracking-tight">Edit Department</h1>
            <p className="text-secondary mt-1">Modify organizational unit and jurisdiction parameters.</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-8">
        <form onSubmit={handleEditSubmit} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-secondary uppercase font-semibold mb-2">Department Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="e.g. Municipal Engineering Office"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm text-secondary uppercase font-semibold mb-2">Jurisdiction Level</label>
              <Select
                value={editJurisdiction}
                onChange={(e) => setEditJurisdiction(e.target.value)}
                options={[
                  { value: 'LOCAL', label: 'Local Government Unit (LGU)' },
                  { value: 'NATIONAL', label: 'National Government Agency / Field Office' }
                ]}
                required
              />
            </div>
          </div>

          <div className="flex gap-4 pt-6 mt-6 border-t border-white/10">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => router.push('/departments')}>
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
