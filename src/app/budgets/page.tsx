'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Wallet, ThumbsUp, ThumbsDown, Pencil, X, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { Button, Input, Select, StatusBadge } from '@/components/ui';

export default function BudgetsPage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [votingBudgetId, setVotingBudgetId] = useState<string | null>(null);
  const [voterName, setVoterName] = useState('');
  const [voterPrivateKey, setVoterPrivateKey] = useState('');
  const [voteMessage, setVoteMessage] = useState('');
  const [executivesMap, setExecutivesMap] = useState<Record<string, any[]>>({});
  const [budgetVotesMap, setBudgetVotesMap] = useState<Record<string, any[]>>({});
  const [attachmentsMap, setAttachmentsMap] = useState<Record<string, any[]>>({});
  const [expandedBudgets, setExpandedBudgets] = useState<Record<string, boolean>>({});

  // Editing State
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ total_amount: '', fiscal_year: '', votes_required: '' });

  const fetchVotesForBudget = async (id: string) => {
    try {
      // In a real app we might want an endpoint specifically for this,
      // but for now we can rely on the fact that the API prevents duplicate voting
      // and we just need a way to filter. Let's create a quick API fetch just for this budget's votes.
      const res = await fetch(`/api/budgets/${id}/votes`);
      if (res.ok) {
        const data = await res.json();
        setBudgetVotesMap(prev => ({ ...prev, [id]: data.votes || [] }));
      }
    } catch (err) { }
  };

  const fetchExecutivesForLgu = async (lguId: string) => {
    if (!lguId || executivesMap[lguId]) return;
    try {
      const res = await fetch(`/api/executives?lgu_id=${lguId}`);
      const data = await res.json();
      setExecutivesMap(prev => ({ ...prev, [lguId]: data.executives || [] }));
    } catch (err) {
      console.error('Failed to fetch executives', err);
    }
  };

  const fetchData = async () => {
    try {
      const [deptRes, budgetRes] = await Promise.all([
        fetch('/api/departments'),
        fetch('/api/budgets')
      ]);
      
      const deptData = await deptRes.json();
      const budgetData = await budgetRes.json();
      
      setDepartments(deptData.departments || []);
      const fetchedBudgets = budgetData.budgets || [];
      setBudgets(fetchedBudgets);

      // Pre-fetch votes and executives so the Audit trace is visible immediately
      fetchedBudgets.forEach((b: any) => {
        fetchVotesForBudget(b.id);
        if (b.lgu_id) fetchExecutivesForLgu(b.lgu_id);
      });
    } catch (err) {
      console.error('Failed to fetch initial data', err);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const toggleAttachments = async (budgetId: string) => {
    setExpandedBudgets(prev => ({ ...prev, [budgetId]: !prev[budgetId] }));
    
    // Only fetch if we don't already have them stored in state map
    if (!attachmentsMap[budgetId]) {
      try {
        const res = await fetch(`/api/budgets/${budgetId}/attachments`);
        if (res.ok) {
          const data = await res.json();
          setAttachmentsMap(prev => ({ ...prev, [budgetId]: data.attachments || [] }));
        }
      } catch (err) {
        console.error('Failed to fetch attachments:', err);
      }
    }
  };

  const handleVote = async (budgetId: string, vote: 'APPROVE' | 'REJECT') => {
    if (!voterName.trim()) {
      setVoteMessage('Please select your Executive ID to vote.');
      return;
    }
    if (!voterPrivateKey.trim()) {
      setVoteMessage('Please provide your RSA Private Key.');
      return;
    }

    setVoteMessage('');
    try {
      const res = await fetch(`/api/budgets/${budgetId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actor_id: voterName.trim(), vote, private_key: voterPrivateKey.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Vote failed');
      setVoteMessage(data.message);
      setVotingBudgetId(null);
      setVoterName('');
      setVoterPrivateKey('');
      fetchData(); // Refresh data
      fetchVotesForBudget(budgetId);
    } catch (err: any) {
      setVoteMessage(err.message);
    }
  };

  const startEditing = (budget: any) => {
    setEditingBudgetId(budget.id);
    setEditData({
      total_amount: budget.total_amount.toString(),
      fiscal_year: budget.fiscal_year.toString(),
      votes_required: budget.votes_required.toString()
    });
    setVoteMessage('');
  };

  const handleEditSubmit = async (budgetId: string) => {
    try {
      const res = await fetch(`/api/budgets/${budgetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          total_amount: editData.total_amount,
          fiscal_year: editData.fiscal_year,
          votes_required: editData.votes_required,
          actor_id: 'SYSTEM'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update proposal');
      setVoteMessage(data.message);
      setEditingBudgetId(null);
      fetchData();
    } catch (err: any) {
      setVoteMessage(err.message);
    }
  };

  const filteredBudgets = selectedDepartmentId
    ? budgets.filter(b => b.department_id === selectedDepartmentId)
    : budgets;

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
            Departments & <span className="gradient-text">Budget Allocation</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl">
            Manage departments and propose budgets. Proposals require Executive Votes before allocation.
          </p>
        </div>
        <div className="flex gap-4">
          <Link href="/budgets/propose">
            <Button><Wallet size={16} /> Propose Budget</Button>
          </Link>
        </div>
      </div>

      {voteMessage && (
        <div className="p-3 rounded-lg bg-accent-cyan/10 border border-accent-cyan text-accent-cyan text-sm animate-fade-in">
          {voteMessage}
        </div>
      )}

      {/* Budgets List - Now Full Width */}
      <div className="glass-panel p-6">
        <div className="flex flex-col xl:flex-row justify-between xl:items-center mb-6 gap-4">
          <div>
            <h2 className="text-xl font-outfit font-bold mb-2">Budget Tracker</h2>
            <StatusBadge status={`${filteredBudgets.length} Total`} />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
            <div className="w-full sm:w-64">
              <Select
                label=""
                id="dept_filter"
                value={selectedDepartmentId}
                onChange={(e) => setSelectedDepartmentId(e.target.value)}
                options={[
                  { value: '', label: '— All Departments —' },
                  ...departments.map(d => ({ value: d.id, label: `${d.name}` }))
                ]}
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {filteredBudgets.length === 0 ? (
            <div className="text-center py-8 text-secondary border border-dashed border-white/10 rounded-lg">
              No budgets found for this selection.
            </div>
          ) : (
            filteredBudgets
              .map((budget) => {
                const percentage = budget.total_amount > 0 ? (budget.utilized_amount / budget.total_amount) * 100 : 0;
                const isVoting = votingBudgetId === budget.id;

                return (
                  <div key={budget.id} className="p-4 bg-black/40 border border-white/5 rounded-lg hover:border-white/20 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-semibold">{budget.dept_name || 'Unknown Dept'}</h3>
                        <p className="text-xs text-secondary mt-1">FY {budget.fiscal_year}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <StatusBadge status={budget.status} />
                        {budget.status === 'PROPOSED' && editingBudgetId !== budget.id && (
                          <button onClick={() => startEditing(budget)} className="text-secondary hover:text-white transition-colors">
                            <Pencil size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Amount and Progress Bar */}
                    <div className="space-y-2 mb-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-secondary">Utilized: ₱ {(budget.utilized_amount || 0).toLocaleString()}</span>
                        <span className="font-semibold">Total: ₱ {budget.total_amount.toLocaleString()}</span>
                      </div>
                      <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-accent-cyan h-2 rounded-full transition-all duration-1000"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Vote Progress Bar & History */}
                    <div className="flex flex-col gap-2 mb-1 border-t border-white/5 pt-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 text-xs">
                          <div className="flex items-center gap-1">
                            <ThumbsUp size={12} className="text-accent-green" />
                            <span className="text-accent-green font-semibold">{budget.approve_count || 0}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <ThumbsDown size={12} className="text-accent-danger" />
                            <span className="text-accent-danger font-semibold">{budget.reject_count || 0}</span>
                          </div>
                        </div>
                        <span className="text-[10px] text-muted uppercase tracking-wider">
                          {budget.votes_required} Required
                        </span>
                      </div>

                      {/* Explicit Voter Trace */}
                      {budgetVotesMap[budget.id] && budgetVotesMap[budget.id].length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {budgetVotesMap[budget.id].map(v => {
                            const mapId = budget.lgu_id || 'lgu-default';
                            const exec = (executivesMap[mapId] || []).find(e => e.id === v.actor_id);
                            const name = exec ? exec.full_name : v.actor_id;
                            const isApprove = v.vote === 'APPROVE';
                            return (
                              <span 
                                key={v.id} 
                                className={`text-[9px] px-1.5 py-0.5 rounded border ${isApprove ? 'bg-accent-green/10 border-accent-green/20 text-accent-green' : 'bg-accent-danger/10 border-accent-danger/20 text-accent-danger'}`}
                                title={new Date(v.created_at).toLocaleString()}
                              >
                                {name} {isApprove ? '✓' : '✗'}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* View Attachments Trigger */}
                    <div className="mt-3">
                      <button 
                        onClick={() => toggleAttachments(budget.id)}
                        className="flex items-center gap-1 text-xs text-secondary hover:text-white transition-colors"
                      >
                        <FileText size={12} />
                        {expandedBudgets[budget.id] ? 'Hide Attachments' : 'View Attachments'}
                        {expandedBudgets[budget.id] ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </button>
                    </div>

                    {/* Attachments Section */}
                    {expandedBudgets[budget.id] && (
                      <div className="mt-3 space-y-2 animate-fade-in pl-2 border-l-2 border-white/10">
                        {!attachmentsMap[budget.id] ? (
                          <div className="text-xs text-muted italic p-2">Loading documents...</div>
                        ) : attachmentsMap[budget.id].length === 0 ? (
                          <div className="text-xs text-muted italic p-2">No documents attached.</div>
                        ) : (
                          attachmentsMap[budget.id].map((att: any) => (
                            <div key={att.id} className="p-2 bg-black/20 rounded border border-white/5 flex items-start gap-2">
                              <FileText size={14} className="text-accent-cyan mt-1 flex-shrink-0" />
                              <div className="overflow-hidden">
                                <p className="text-xs font-medium text-white truncate" title={att.file_name}>
                                  {att.file_path ? (
                                    <a href={att.file_path} target="_blank" rel="noopener noreferrer" className="hover:underline text-accent-cyan">
                                      {att.file_name}
                                    </a>
                                  ) : (
                                    att.file_name
                                  )}
                                </p>
                                <p className="text-[10px] text-muted font-mono truncate" title={att.file_hash}>SHA-256: {att.file_hash}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Inline Edit Form */}
                    {editingBudgetId === budget.id && (
                      <div className="mt-4 pt-4 border-t border-white/5 space-y-3 animate-fade-in">
                        <Input
                          label="Total Amount"
                          type="number"
                          value={editData.total_amount}
                          onChange={(e) => setEditData({ ...editData, total_amount: e.target.value })}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <Input
                            label="Fiscal Year"
                            type="number"
                            value={editData.fiscal_year}
                            onChange={(e) => setEditData({ ...editData, fiscal_year: e.target.value })}
                          />
                          <Select
                            label="Votes Required"
                            value={editData.votes_required}
                            onChange={(e) => setEditData({ ...editData, votes_required: e.target.value })}
                            options={[
                              { value: '1', label: '1 Vote' },
                              { value: '2', label: '2 Votes' },
                              { value: '3', label: '3 Votes' },
                              { value: '5', label: '5 Votes' },
                              { value: '7', label: '7 Votes' },
                            ]}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button className="flex-1 text-xs" onClick={() => handleEditSubmit(budget.id)}>Save Changes</Button>
                          <Button variant="ghost" className="flex-1 text-xs" onClick={() => setEditingBudgetId(null)}>Cancel</Button>
                        </div>
                      </div>
                    )}

                    {/* Executive Vote Section */}
                    {budget.status === 'PROPOSED' && editingBudgetId !== budget.id && (
                      <div className="mt-4 pt-4 border-t border-white/5">
                        {isVoting ? (
                          <div className="space-y-3 animate-fade-in">
                            {(() => {
                              const effectiveLguId = budget.lgu_id || 'lgu-default';
                              return (
                                <Select
                                  label="Select Executive"
                                  id={`voter-${budget.id}`}
                                  value={voterName}
                                  onChange={(e) => setVoterName(e.target.value)}
                                  options={[
                                    { value: '', label: '— Select Executive —' },
                                    ...(executivesMap[effectiveLguId] || [])
                                      .filter((ex: any) => {
                                        const voted = budgetVotesMap[budget.id] || [];
                                        return !voted.some((v: any) => v.actor_id === ex.id);
                                      })
                                      .map((ex: any) => ({
                                        value: ex.id,
                                        label: `${ex.full_name} (${ex.position_title})`
                                      }))
                                  ]}
                                />
                              );
                            })()}
                            <label className="text-sm font-medium text-secondary mt-3 mb-1 block">Digital Signature (Private Key)</label>
                            <textarea
                              placeholder="-----BEGIN PRIVATE KEY-----..."
                              className="w-full bg-black/40 border border-white/20 rounded px-3 py-2 outline-none text-[10px] font-mono focus:border-accent-cyan resize-none custom-scrollbar"
                              rows={4}
                              value={voterPrivateKey}
                              onChange={(e) => setVoterPrivateKey(e.target.value)}
                            />
                            <div className="flex gap-3">
                              <Button
                                className="flex-1 text-xs"
                                onClick={() => handleVote(budget.id, 'APPROVE')}
                              >
                                <ThumbsUp size={14} /> Approve
                              </Button>
                              <Button
                                variant="ghost"
                                className="flex-1 text-xs text-accent-danger"
                                onClick={() => handleVote(budget.id, 'REJECT')}
                              >
                                <ThumbsDown size={14} /> Reject
                              </Button>
                            </div>
                            <button
                              className="text-xs text-muted hover:text-white transition-colors w-full text-center"
                              onClick={() => { setVotingBudgetId(null); setVoterName(''); setVoterPrivateKey(''); }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            className="w-full text-xs text-accent-cyan border-accent-cyan/30"
                            onClick={() => {
                              setVotingBudgetId(budget.id);
                              const effectiveLguId = budget.lgu_id || 'lgu-default';
                              fetchExecutivesForLgu(effectiveLguId);
                              fetchVotesForBudget(budget.id);
                            }}
                          >
                            Cast Executive Vote
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
          )}
        </div>
      </div>
    </div>
  );
}
