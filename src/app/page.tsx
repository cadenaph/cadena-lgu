'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, Activity, Users, Building2, Wallet } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

const PIE_COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899'];

import PublicPortal from '@/app/public/page';
import { useAuth } from '@/contexts/AuthContext';

export default function Home() {
  const { user, isLoading } = useAuth();
  
  if (isLoading) return <div className="p-8 text-center text-secondary">Loading...</div>;
  
  if (!user) {
    return <PublicPortal />;
  }

  return <DashboardContent />;
}

function DashboardContent() {
  const [metrics, setMetrics] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [ledgerBlocks, setLedgerBlocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/dashboard').then(r => r.json()),
      fetch('/api/ledger?page=1').then(r => r.json())
    ]).then(([dashData, ledgerData]) => {
      setMetrics(dashData.metrics || {});
      setCharts(dashData.charts || {});
      setLedgerBlocks((ledgerData.blocks || []).slice(0, 5));
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const metricCards = metrics ? [
    {
      label: 'Fund Utilization (2026)',
      value: (metrics.utilizedBudget > 0 || metrics.totalBudget2026 > 0)
        ? `₱ ${(metrics.utilizedBudget / 1_000_000).toFixed(1)}M / ${(metrics.totalBudget2026 / 1_000_000).toFixed(1)}M`
        : '₱ 0',
      sub: `${metrics.totalBudget2026 > 0 ? ((metrics.utilizedBudget / metrics.totalBudget2026) * 100).toFixed(1) : 0}% of Approved Regional Budget utilized`,
      icon: Wallet,
      color: 'text-accent-green',
      bg: 'bg-accent-green/10'
    },
    {
      label: 'Active Projects',
      value: String(metrics.activeProcurements ?? 0),
      sub: 'Projects in pipeline',
      icon: Activity,
      color: 'text-accent-cyan',
      bg: 'bg-accent-cyan/10'
    },
    {
      label: 'Approved Vendors',
      value: String(metrics.approvedVendors ?? 0),
      sub: 'KYC-verified vendors',
      icon: Users,
      color: 'text-accent-purple',
      bg: 'bg-accent-purple/10'
    },
    {
      label: 'Departments',
      value: String(metrics.totalDepartments ?? 0),
      sub: 'National & Local offices',
      icon: Building2,
      color: 'text-accent-blue',
      bg: 'bg-accent-blue/10'
    }
  ] : [];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col mb-2">
        <h1 className="text-3xl font-outfit font-bold tracking-tight mb-2">
          Local Government <span className="gradient-text">Transparency Portal</span>
        </h1>
        <p className="text-secondary text-sm">
          Welcome back. The system is operating securely under an immutable cryptographic ledger.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card animate-pulse h-32" />
          ))
          : metricCards.map((m, i) => {
            const Icon = m.icon;
            return (
              <div key={i} className="glass-card">
                <div className="flex justify-between items-start mb-4">
                  <div className={`p-3 rounded-xl ${m.bg} ${m.color}`}>
                    <Icon size={22} />
                  </div>
                </div>
                <h3 className="text-2xl font-bold font-outfit mb-1">{m.value}</h3>
                <p className="text-sm font-medium text-white/80">{m.label}</p>
                <p className="text-xs text-secondary mt-0.5">{m.sub}</p>
              </div>
            );
          })
        }
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Chart 1: Budget Utilization Pie */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-outfit font-bold mb-1">Budget Utilization</h2>
          <p className="text-xs text-secondary mb-6">Approved 2026 Budget: Utilized vs Remaining</p>
          {loading ? (
            <div className="h-64 animate-pulse bg-white/5 rounded-lg" />
          ) : !metrics?.totalBudget2026 ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-lg text-secondary text-sm">
              No approved budgets recorded for 2026 yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={charts?.budgetUtilization || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {(charts?.budgetUtilization || []).map((entry: any, idx: number) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => `₱ ${Number(val).toLocaleString()}`}
                  contentStyle={{ background: '#0d0d14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', zIndex: 50 }}
                  itemStyle={{ fontSize: '12px', color: '#fff' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#aaa', paddingTop: '10px' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 1.5: Awarded vs Released Pie */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-outfit font-bold mb-1">Deployed Capital</h2>
          <p className="text-xs text-secondary mb-6">Total Disbursed vs Total Awarded Project Valuation</p>
          {loading ? (
            <div className="h-64 animate-pulse bg-white/5 rounded-lg" />
          ) : !charts?.awardedVsReleased ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-lg text-secondary text-sm">
              No awarded projects recorded.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={charts?.awardedVsReleased || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {(charts?.awardedVsReleased || []).map((entry: any, idx: number) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any, name: any) => [`₱ ${Number(val).toLocaleString()}`, name]}
                  contentStyle={{ background: '#0d0d14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', zIndex: 50 }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#aaa' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 2: Procurement Status Bar Chart */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-outfit font-bold mb-1">Procurement Status Breakdown</h2>
          <p className="text-xs text-secondary mb-6">Active pipeline stages across all departments</p>
          {loading ? (
            <div className="h-64 animate-pulse bg-white/5 rounded-lg" />
          ) : !charts?.procurementStatuses?.length ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-lg text-secondary text-sm">
              No procurement data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={charts?.procurementStatuses || []} margin={{ top: 4, right: 8, left: -20, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#888', fontSize: 10 }}
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fill: '#888', fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: '#0d0d14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {(charts?.procurementStatuses || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Chart 3: Budget Allocation Per Department */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-outfit font-bold mb-1">Budget Allocation per Department</h2>
          <p className="text-xs text-secondary mb-6">Pending vs Approved 2026 Allocations by Org Unit</p>
          {loading ? (
            <div className="h-64 animate-pulse bg-white/5 rounded-lg" />
          ) : !charts?.budgetAllocations?.length ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-lg text-secondary text-sm">
              No budget allocation data found.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={charts?.budgetAllocations || []} margin={{ top: 10, right: 10, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fill: '#888', fontSize: 10 }} 
                  angle={-25} 
                  textAnchor="end" 
                  interval={0}
                />
                <YAxis 
                  tick={{ fill: '#888', fontSize: 10 }} 
                  tickFormatter={(val) => `₱ ${(val / 1000000).toFixed(1)}M`}
                />
                <Tooltip 
                  formatter={(val: any) => `₱ ${Number(val).toLocaleString()}`}
                  contentStyle={{ background: '#0d0d14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '20px' }} />
                <Bar dataKey="approved" name="Approved Budget" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} />
                <Bar dataKey="pending" name="Pending Review" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 4: Fund Releases Per Project */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-outfit font-bold mb-1">Total Fund Releases per Project</h2>
          <p className="text-xs text-secondary mb-6">Aggregated Disbursed Transactions (Department grouped)</p>
          {loading ? (
            <div className="h-64 animate-pulse bg-white/5 rounded-lg" />
          ) : !charts?.fundReleasesByProject?.length ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-white/10 rounded-lg text-secondary text-sm">
              No deployed funds yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              {/* Using a vertical bar chart for high readability of project names */}
              <BarChart 
                layout="vertical" 
                data={charts?.fundReleasesByProject || []} 
                margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
                <XAxis 
                  type="number" 
                  tick={{ fill: '#888', fontSize: 10 }} 
                  tickFormatter={(val) => `₱ ${(val / 1000000).toFixed(1)}M`}
                />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  tick={{ fill: '#fff', fontSize: 9 }} 
                  width={150} 
                  interval={0}
                />
                <Tooltip 
                  formatter={(val: any, name: any, props: any) => [
                    `₱ ${Number(val).toLocaleString()}`, 
                    props.payload.department
                  ]}
                  contentStyle={{ background: '#0d0d14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }}
                />
                <Bar dataKey="amount" fill="#06b6d4" radius={[0, 4, 4, 0]}>
                  {(charts?.fundReleasesByProject || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[(idx + 1) % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Ledger Activity */}
      <div className="glass-panel p-6 animate-fade-in delay-300">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="text-accent-cyan" size={20} />
          <h2 className="text-lg font-outfit font-bold">Live Immutable Ledger</h2>
        </div>
        <p className="text-xs text-secondary mb-4">Real-time cryptographic trail of system mutations</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ledgerBlocks.map((block) => (
            <div key={block.id} className="p-3 bg-black/40 rounded border border-white/5 text-sm">
              <div className="flex justify-between items-start mb-2">
                <span className="font-semibold text-accent-cyan text-xs">{block.action_type}</span>
                <span className="text-[10px] text-muted">{new Date(block.timestamp).toLocaleTimeString()}</span>
              </div>
              <div className="text-xs text-secondary mb-2 break-all font-mono bg-black/60 p-1.5 rounded">
                {block.hash.substring(0, 20)}...
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-muted">Actor: {block.actor_id.substring(0, 8)}</span>
                <StatusBadge status="LOGGED" />
              </div>
            </div>
          ))}
          {ledgerBlocks.length === 0 && !loading && (
            <div className="col-span-3 text-center text-sm text-secondary py-8 border border-dashed border-white/10 rounded-lg">
              No recent ledger activity
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
