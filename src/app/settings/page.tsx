'use client';

import { useState, useEffect, FormEvent } from 'react';
import { Settings, MapPin, Users, Building, Plus, Pencil, X, Save, CheckCircle2, ShieldCheck, ChevronRight, KeyRound } from 'lucide-react';
import { Button, Input, Select, StatusBadge } from '@/components/ui';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

type SignatoryStep = {
  step_key: string;
  label: string;
  executive_id: string | null;
  executive_name: string | null;
  executive_public_key: string | null;
  executive_position: string | null;
};

type MultisigSlot = {
  id: string;
  slot_label: string;
  executive_id: string | null;
  executive_name: string | null;
  executive_public_key: string | null;
  sort_order: number;
};

export default function SettingsPage() {
  const { user } = useAuth();
  const isVendor = user?.role === 'VENDOR';

  const [activeTab, setActiveTab] = useState<'lgu' | 'committees' | 'executives' | 'pipeline' | 'password'>(
    isVendor ? 'password' : 'lgu'
  );

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState(false);

  // LGU Data
  const [lguId, setLguId] = useState('');
  const [lguName, setLguName] = useState('');
  const [lguRegion, setLguRegion] = useState('');
  const [isSavingLgu, setIsSavingLgu] = useState(false);

  // Committee Data
  const [committees, setCommittees] = useState<any[]>([]);
  const [editingCommitteeId, setEditingCommitteeId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');

  // Executive Data
  const [executives, setExecutives] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [editingExecId, setEditingExecId] = useState<string | null>(null);

  const [exName, setExName] = useState('');
  const [exPosition, setExPosition] = useState('');
  const [exCommittee, setExCommittee] = useState('');
  const [exEmail, setExEmail] = useState('');
  const [exPhone, setExPhone] = useState('');
  const [generatedPrivateKey, setGeneratedPrivateKey] = useState<string | null>(null);

  // Pipeline Signatory Data
  const [signatorySteps, setSignatorySteps] = useState<SignatoryStep[]>([]);
  const [multisigSlots, setMultisigSlots] = useState<MultisigSlot[]>([]);
  const [savingStep, setSavingStep] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [stepAssignments, setStepAssignments] = useState<Record<string, string>>({});
  const [slotAssignments, setSlotAssignments] = useState<Record<string, string>>({});
  const [slotLabels, setSlotLabels] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (isVendor) { setLoading(false); return; } // vendors don't need admin data
    try {
      const [lguRes, comRes, execRes, posRes, sigRes] = await Promise.all([
        fetch('/api/lgus').then(r => r.json()),
        fetch('/api/committees').then(r => r.json()),
        fetch('/api/executives').then(r => r.json()),
        fetch('/api/positions').then(r => r.json()),
        fetch('/api/pipeline-signatories').then(r => r.json()),
      ]);

      if (lguRes.lgus && lguRes.lgus.length > 0) {
        setLguId(lguRes.lgus[0].id);
        setLguName(lguRes.lgus[0].name);
        setLguRegion(lguRes.lgus[0].region);
      }
      setCommittees(comRes.committees || []);
      setExecutives(execRes.executives || []);
      setPositions(posRes.positions || []);

      const steps: SignatoryStep[] = sigRes.steps || [];
      const slots: MultisigSlot[] = sigRes.slots || [];
      setSignatorySteps(steps);
      setMultisigSlots(slots);

      const stepMap: Record<string, string> = {};
      steps.forEach(s => { stepMap[s.step_key] = s.executive_id || ''; });
      setStepAssignments(stepMap);

      const slotMap: Record<string, string> = {};
      const labelMap: Record<string, string> = {};
      slots.forEach(s => {
        slotMap[s.id] = s.executive_id || '';
        labelMap[s.id] = s.slot_label;
      });
      setSlotAssignments(slotMap);
      setSlotLabels(labelMap);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData() }, []);

  const handleSaveLgu = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingLgu(true);
    try {
      const res = await fetch('/api/lgus', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lguId, name: lguName, region: lguRegion })
      });
      if (!res.ok) throw new Error('Failed to update LGU');
      alert('LGU details updated successfully!');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSavingLgu(false);
    }
  };

  const handeSubmitCommittee = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (!editingCommitteeId) return;
      const body = { id: editingCommitteeId, name: cName, description: cDesc };
      const res = await fetch('/api/committees', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setEditingCommitteeId(null);
      setCName('');
      setCDesc('');
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handeSubmitExecutive = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (!editingExecId) return;
      const body = {
        id: editingExecId,
        full_name: exName,
        position_id: exPosition,
        committee_id: exCommittee || null,
        email: exEmail,
        phone: exPhone
      };
      const res = await fetch('/api/executives', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setEditingExecId(null);
      setExName(''); setExPosition(''); setExCommittee(''); setExEmail(''); setExPhone('');
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSaveStepSignatory = async (step_key: string) => {
    setSavingStep(step_key);
    try {
      const res = await fetch('/api/pipeline-signatories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step_key, executive_id: stepAssignments[step_key] || null })
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingStep(null);
    }
  };

  const handleSaveSlot = async (slotId: string) => {
    setSavingSlot(slotId);
    try {
      const res = await fetch('/api/pipeline-signatories/multisig', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: slotId,
          executive_id: slotAssignments[slotId] || null,
          slot_label: slotLabels[slotId]
        })
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingSlot(null);
    }
  };

  const executiveOptions = [
    { value: '', label: '— Unassigned —' },
    ...executives.map(e => ({ value: e.id, label: `${e.full_name} (${e.position_title || 'No Position'})` }))
  ];

  const STEP_ICONS: Record<string, string> = {
    PENDING_BAC: '🔍',
    PENDING_INSPECTION: '🏗️',
    PENDING_BUDGET: '💼',
    PENDING_ACCOUNTING: '🧾',
    PENDING_APPROVAL: '✍️',
    PENDING_TREASURY: '🏦',
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess(false);
    if (newPassword !== confirmPassword) { setPwdError('Passwords do not match.'); return; }
    if (newPassword.length < 8) { setPwdError('Password must be at least 8 characters.'); return; }
    setPwdLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user?.id, currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password.');
      setPwdSuccess(true);
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err: any) {
      setPwdError(err.message);
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      <div className="flex flex-col mb-4">
        <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2 flex items-center gap-3">
          <Settings className="text-accent-blue" />
          {isVendor ? 'Account' : 'System'} <span className="gradient-text">Settings</span>
        </h1>
        <p className="text-secondary text-sm">
          {isVendor
            ? 'Manage your contractor account security settings.'
            : 'Configure LGU metadata, manage Committees, assign Local Executives, and configure the Disbursement Pipeline signatories.'}
        </p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted">Loading settings...</div>
      ) : (
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar Nav */}
          <div className="w-full md:w-64 space-y-2">
            {/* Password tab always visible */}
            <button
              onClick={() => setActiveTab('password')}
              className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${
                activeTab === 'password' ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/20' : 'hover:bg-white/5 text-secondary'
              }`}
            >
              <KeyRound size={18} /> Change Password
            </button>

            {/* Admin-only tabs */}
            {!isVendor && (
              <>
                <button
                  onClick={() => setActiveTab('lgu')}
                  className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${
                    activeTab === 'lgu' ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/20' : 'hover:bg-white/5 text-secondary'
                  }`}
                >
                  <MapPin size={18} /> LGU Information
                </button>
                <button
                  onClick={() => setActiveTab('executives')}
                  className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${
                    activeTab === 'executives' ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/20' : 'hover:bg-white/5 text-secondary'
                  }`}
                >
                  <Users size={18} /> Local Executives
                </button>
                <button
                  onClick={() => setActiveTab('committees')}
                  className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${
                    activeTab === 'committees' ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/20' : 'hover:bg-white/5 text-secondary'
                  }`}
                >
                  <Building size={18} /> Committees
                </button>
                <button
                  onClick={() => setActiveTab('pipeline')}
                  className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${
                    activeTab === 'pipeline' ? 'bg-accent-purple/10 text-accent-purple border border-accent-purple/20' : 'hover:bg-white/5 text-secondary'
                  }`}
                >
                  <ShieldCheck size={18} /> Disbursement Signatories
                </button>
              </>
            )}
          </div>

          {/* Tab Content */}
          <div className="flex-1">
            
            {/* CHANGE PASSWORD TAB */}
            {activeTab === 'password' && (
              <div className="glass-panel p-6 animate-fade-in max-w-lg">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center">
                    <KeyRound size={20} className="text-accent-cyan" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-outfit">Change Password</h2>
                    <p className="text-xs text-secondary mt-0.5">Update your account login password</p>
                  </div>
                </div>

                {pwdSuccess && (
                  <div className="mb-5 p-4 rounded-xl bg-accent-green/10 border border-accent-green/30 text-accent-green text-sm font-medium flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 size={16} /> Password updated successfully.
                  </div>
                )}
                {pwdError && (
                  <div className="mb-5 p-4 rounded-xl bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-sm font-medium animate-fade-in">
                    {pwdError}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <Input
                    type="password"
                    label="Current Password"
                    id="currentPassword"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    required
                  />
                  <Input
                    type="password"
                    label="New Password"
                    id="newPassword"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <Input
                    type="password"
                    label="Confirm New Password"
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <Button type="submit" isLoading={pwdLoading} className="w-full mt-2">
                    <KeyRound size={16} /> Update Password
                  </Button>
                </form>
              </div>
            )}

            {/* LGU TAB */}
            {activeTab === 'lgu' && (

              <div className="glass-panel p-6 animate-fade-in">
                <h2 className="text-xl font-bold font-outfit mb-6">Local Government Unit Details</h2>
                <form onSubmit={handleSaveLgu} className="space-y-6 max-w-lg">
                  <Input label="LGU Name" id="lguName" value={lguName} onChange={e => setLguName(e.target.value)} required />
                  <Input label="Region" id="lguRegion" value={lguRegion} onChange={e => setLguRegion(e.target.value)} required />
                  <Button type="submit" isLoading={isSavingLgu}><Save size={16} /> Save Changes</Button>
                </form>
              </div>
            )}

            {/* COMMITTEES TAB */}
            {activeTab === 'committees' && (
              <div className="animate-fade-in space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold font-outfit">Committees</h2>
                  <Link href="/settings/committees/new">
                    <Button><Plus size={16} /> Add Committee</Button>
                  </Link>
                </div>

                {editingCommitteeId && (
                  <div className="glass-panel p-6 border-accent-cyan/20">
                    <h3 className="text-sm font-bold mb-4">Edit Committee</h3>
                    <form onSubmit={handeSubmitCommittee} className="space-y-4 max-w-lg">
                      <Input label="Committee Name" id="cName" value={cName} onChange={e => setCName(e.target.value)} required />
                      <Input label="Description" id="cDesc" value={cDesc} onChange={e => setCDesc(e.target.value)} />
                      <div className="flex gap-3">
                        <Button type="submit"><Save size={16} /> Save Changes</Button>
                        <Button type="button" variant="ghost" onClick={() => { setEditingCommitteeId(null); setCName(''); setCDesc(''); }}>Cancel</Button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {committees.map(c => (
                    <div key={c.id} className="glass-card flex justify-between items-start">
                      <div>
                        <h3 className="font-bold">{c.name}</h3>
                        <p className="text-sm text-secondary line-clamp-2">{c.description}</p>
                      </div>
                      <button onClick={() => { setEditingCommitteeId(c.id); setCName(c.name); setCDesc(c.description || ''); }} className="text-muted hover:text-white"><Pencil size={14} /></button>
                    </div>
                  ))}
                  {committees.length === 0 && !editingCommitteeId && (
                    <div className="col-span-full py-8 text-center text-muted border border-dashed border-white/10 rounded-lg">No committees defined yet.</div>
                  )}
                </div>
              </div>
            )}

            {/* EXECUTIVES TAB */}
            {activeTab === 'executives' && (
              <div className="animate-fade-in space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold font-outfit">Local Executives</h2>
                  <Link href="/settings/executives/new">
                    <Button><Plus size={16} /> Add Executive</Button>
                  </Link>
                </div>

                {editingExecId && (
                  <div className="glass-panel p-6 border-accent-cyan/20">
                    <h3 className="text-sm font-bold mb-4">Edit Executive Profile</h3>
                    <form onSubmit={handeSubmitExecutive} className="space-y-4 grid grid-cols-1 md:grid-cols-2 gap-x-4">
                      <div className="col-span-1 md:col-span-2 space-y-4">
                         <Input label="Full Name" id="exName" value={exName} onChange={e => setExName(e.target.value)} required />
                      </div>
                      <div className="space-y-4">
                        <Select label="Position" id="exPosition" value={exPosition} onChange={e => setExPosition(e.target.value)} options={[{value: '', label: 'Select Position...'}, ...positions.map(p => ({value: p.id, label: p.title}))]} required />
                        <Input type="email" label="Email Address" id="exEmail" value={exEmail} onChange={e => setExEmail(e.target.value)} />
                      </div>
                      <div className="space-y-4">
                        <Select label="Committee Membership" id="exCommittee" value={exCommittee} onChange={e => setExCommittee(e.target.value)} options={[{value: '', label: 'None'}, ...committees.map(c => ({value: c.id, label: c.name}))]} />
                        <Input type="tel" label="Phone Number" id="exPhone" value={exPhone} onChange={e => setExPhone(e.target.value)} />
                      </div>
                      <div className="col-span-1 md:col-span-2 flex gap-3 mt-4 pt-4 border-t border-white/5">
                        <Button type="submit"><Save size={16} /> Save Changes</Button>
                        <Button type="button" variant="ghost" onClick={() => setEditingExecId(null)}>Cancel</Button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4">
                  {executives.map(ex => (
                    <div key={ex.id} className="glass-card flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold">{ex.full_name}</h3>
                          <StatusBadge status={ex.position_title} />
                        </div>
                        <div className="text-sm text-secondary flex flex-wrap gap-x-4">
                          <span>{ex.email || 'No email'}</span>
                          <span>{ex.phone || 'No phone'}</span>
                          {ex.committee_name && <span className="text-accent-cyan">Team: {ex.committee_name}</span>}
                        </div>
                      </div>
                      <button onClick={() => {
                        setEditingExecId(ex.id);
                        setExName(ex.full_name);
                        setExPosition(ex.position_id);
                        setExCommittee(ex.committee_id || '');
                        setExEmail(ex.email || '');
                        setExPhone(ex.phone || '');
                      }} className="text-muted hover:text-white bg-white/5 p-2 rounded-lg"><Pencil size={14} /></button>
                    </div>
                  ))}
                  {executives.length === 0 && !editingExecId && (
                     <div className="py-8 text-center text-muted border border-dashed border-white/10 rounded-lg">No executives configured.</div>
                  )}
                </div>
              </div>
            )}

            {/* PIPELINE SIGNATORIES TAB */}
            {activeTab === 'pipeline' && (
              <div className="animate-fade-in space-y-8">
                <div>
                  <h2 className="text-xl font-bold font-outfit mb-1">Disbursement Pipeline Signatories</h2>
                  <p className="text-sm text-secondary mb-6">
                    Assign an executive to each disbursement step. They must enter their private key to advance a fund through that step.
                  </p>

                  {/* Step Signatory Cards */}
                  <div className="space-y-3">
                    {signatorySteps.map((step, idx) => {
                      const isMultiSig = step.step_key === 'PENDING_APPROVAL';
                      const hasKey = !!step.executive_public_key;
                      return (
                        <div key={step.step_key} className={`glass-panel p-5 border ${isMultiSig ? 'border-accent-purple/30' : 'border-white/10'}`}>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-sm shrink-0">
                                {STEP_ICONS[step.step_key] || idx + 1}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-semibold text-sm">{step.label}</h3>
                                  {step.executive_name && (
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${hasKey ? 'bg-accent-green/10 text-accent-green border border-accent-green/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                                      {hasKey ? '🔑 Key Configured' : '⚠️ No Key Pair'}
                                    </span>
                                  )}
                                </div>
                                {step.executive_name && (
                                  <p className="text-xs text-secondary mt-0.5">{step.executive_name} · {step.executive_position}</p>
                                )}
                                {!step.executive_name && (
                                  <p className="text-xs text-muted mt-0.5 italic">No signatory assigned — step will advance without key verification</p>
                                )}
                              </div>
                            </div>

                            {!isMultiSig && (
                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-blue/50 min-w-[220px]"
                                  value={stepAssignments[step.step_key] || ''}
                                  onChange={e => setStepAssignments(prev => ({ ...prev, [step.step_key]: e.target.value }))}
                                >
                                  {executiveOptions.map(o => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                  ))}
                                </select>
                                <Button
                                  onClick={() => handleSaveStepSignatory(step.step_key)}
                                  isLoading={savingStep === step.step_key}
                                  className="shrink-0"
                                >
                                  <Save size={14} /> Save
                                </Button>
                              </div>
                            )}
                            {isMultiSig && (
                              <span className="text-xs text-accent-purple bg-accent-purple/10 border border-accent-purple/20 px-3 py-1.5 rounded-lg shrink-0">
                                Configure slots below
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Multi-Sig Slots Section */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px flex-1 bg-white/10" />
                    <h3 className="text-sm font-bold text-accent-purple uppercase tracking-wider whitespace-nowrap">Multi-Sig Treasury Dispatch — Approver Slots</h3>
                    <div className="h-px flex-1 bg-white/10" />
                  </div>
                  <p className="text-xs text-secondary mb-5">
                    All assigned slots must enter their private keys (in any order) to advance a fund to Treasury Release.
                  </p>

                  <div className="space-y-3">
                    {multisigSlots.map((slot, idx) => {
                      const hasKey = !!slot.executive_public_key;
                      return (
                        <div key={slot.id} className="glass-panel p-5 border border-accent-purple/20">
                          <div className="flex items-center gap-4 flex-wrap">
                            <div className="w-7 h-7 rounded-full bg-accent-purple/20 border border-accent-purple/30 flex items-center justify-center text-xs font-bold text-accent-purple shrink-0">
                              {idx + 1}
                            </div>
                            <input
                              type="text"
                              value={slotLabels[slot.id] || ''}
                              onChange={e => setSlotLabels(prev => ({ ...prev, [slot.id]: e.target.value }))}
                              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-purple/50 w-52"
                              placeholder="Slot label..."
                            />
                            <select
                              className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-purple/50 flex-1 min-w-[200px]"
                              value={slotAssignments[slot.id] || ''}
                              onChange={e => setSlotAssignments(prev => ({ ...prev, [slot.id]: e.target.value }))}
                            >
                              {executiveOptions.map(o => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>

                            {slot.executive_name && (
                              <span className={`text-[10px] px-2 py-1 rounded-full font-mono shrink-0 ${hasKey ? 'bg-accent-green/10 text-accent-green border border-accent-green/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                                {hasKey ? '🔑 Key Ready' : '⚠️ No Key'}
                              </span>
                            )}

                            <Button
                              onClick={() => handleSaveSlot(slot.id)}
                              isLoading={savingSlot === slot.id}
                              className="shrink-0"
                            >
                              <Save size={14} /> Save
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
