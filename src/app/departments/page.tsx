'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Pencil, Trash2 } from 'lucide-react';
import { Button, StatusBadge, Input, Select } from '@/components/ui';

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<any[]>([]);

  const fetchDepartments = () => {
    fetch('/api/departments')
      .then(res => res.json())
      .then(data => setDepartments(data.departments || []));
  };

  useEffect(() => { fetchDepartments(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this department?')) return;
    try {
      const res = await fetch('/api/departments', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, actor_id: 'SYSTEM' })
      });
      if (res.ok) fetchDepartments();
      else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
      }
    } catch (e: any) { alert(e.message); }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Local Government <span className="gradient-text">Agencies</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            Manage the list of Active Departments and National Agencies under the jurisdiction.
          </p>
        </div>
        <div className="flex gap-4">
          <Link href="/departments/new">
            <Button><Building2 size={16} /> New Department</Button>
          </Link>
        </div>
      </div>

      <div className="glass-panel p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h2 className="text-xl font-outfit font-bold mb-2">Registered Departments</h2>
            <StatusBadge status={`${departments.length} Total`} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.length === 0 ? (
            <div className="col-span-full text-center py-8 text-secondary border border-dashed border-white/10 rounded-lg">
              No departments registered yet.
            </div>
          ) : (
            departments
              .map((dept) => (
                <div key={dept.id} className="p-5 bg-black/40 border border-white/5 rounded-xl flex flex-col justify-between hover:border-white/20 transition-colors">
                  <div>
                    <h3 className="font-semibold text-lg">{dept.name}</h3>
                    <p className="text-xs text-secondary mt-2">
                      {dept.jurisdiction} {dept.lgu_name ? `• ${dept.lgu_name}` : ''}
                    </p>
                  </div>
                  <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between text-right">
                    <span className="text-[10px] font-mono tracking-wider text-muted py-1 px-2 rounded bg-white/5">
                      ID: ...{dept.id.substring(dept.id.length - 8)}
                    </span>
                    <div className="flex gap-2">
                       <Link href={`\/departments\/${dept.id}/edit`}>
                         <Button variant="secondary" className="px-2 py-1 h-auto">
                           <Pencil size={14} />
                         </Button>
                       </Link>
                       <button
                         className="px-2 py-1 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded border border-red-500/20 transition-colors"
                         onClick={() => handleDelete(dept.id)}
                       >
                         <Trash2 size={14} />
                       </button>
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      </div>

    </div>
  );
}
