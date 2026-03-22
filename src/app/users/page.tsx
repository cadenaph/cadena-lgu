'use client';

import { useState, useEffect, FormEvent } from 'react';
import { Users, UserPlus, Pencil, Trash2 } from 'lucide-react';
import { Button, Input, Select, StatusBadge } from '@/components/ui';
import Link from 'next/link';

export default function UserManagementPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditForm, setShowEditForm] = useState(false);
  
  // Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('LOCAL_EXECUTIVE');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      setUsers(data.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers() }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email && !mobile) {
      setError('At least an email address or mobile number is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (!editingId) return; // Only process Edits in this module now
      
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingId, name, role, email, mobile })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      setShowEditForm(false);
      resetForm();
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this user?')) return;
    try {
      const res = await fetch('/api/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!res.ok) throw new Error('Failed to delete user');
      fetchUsers();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setRole('LOCAL_EXECUTIVE');
    setEmail('');
    setMobile('');
    setError('');
  };

  const openEdit = (user: any) => {
    setEditingId(user.id);
    setName(user.name);
    setRole(user.role);
    setEmail(user.email || '');
    setMobile(user.mobile || '');
    setShowEditForm(true);
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-end gap-4">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2 flex items-center gap-3">
            <Users className="text-accent-blue" />
            User <span className="gradient-text">Management</span>
          </h1>
          <p className="text-secondary text-sm">
            Manage system users, assign roles, and provision local executive accounts with required contact validation.
          </p>
        </div>
        <Link href="/users/new">
          <Button>
            <UserPlus size={16} /> Add User
          </Button>
        </Link>
      </div>

      {showEditForm && (
        <div className="glass-panel p-6 border-accent-blue/30 max-w-2xl">
          <h2 className="text-xl font-bold font-outfit mb-4">Edit User Profile</h2>
          
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-accent-danger/10 border border-accent-danger text-accent-danger text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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

            <div className="flex gap-3 justify-end pt-4 border-t border-white/10">
               <Button type="button" variant="ghost" onClick={() => setShowEditForm(false)}>Cancel</Button>
               <Button type="submit" isLoading={isSubmitting}>Save Changes</Button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted">Loading user accounts...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map(user => (
            <div key={user.id} className="glass-card flex flex-col justify-between">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-bold text-lg">{user.name}</h3>
                  <div className="mt-1">
                    <StatusBadge status={user.role} />
                  </div>
                </div>
                {user.requires_password_change === 1 && (
                   <span className="text-[10px] bg-accent-warning/20 text-accent-warning px-2 py-0.5 rounded border border-accent-warning/30">
                     Setup Pending
                   </span>
                )}
              </div>
              
              <div className="space-y-1 mb-6 text-sm text-secondary">
                {user.email && <div>Email: {user.email}</div>}
                {user.mobile && <div>Phone: {user.mobile}</div>}
              </div>

              <div className="flex justify-end gap-2 border-t border-white/5 pt-3">
                <button onClick={() => openEdit(user)} className="p-2 text-secondary hover:text-white transition-colors bg-white/5 hover:bg-white/10 rounded-lg">
                  <Pencil size={14} />
                </button>
                <button onClick={() => handleDelete(user.id)} className="p-2 text-accent-danger/70 hover:text-accent-danger transition-colors bg-accent-danger/5 hover:bg-accent-danger/20 rounded-lg">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}

          {users.length === 0 && (
            <div className="col-span-full py-12 text-center border border-dashed border-white/10 rounded-lg text-secondary">
              No users registered in the system.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
