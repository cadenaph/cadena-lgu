'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  MapPin,
  Building2,
  Briefcase,
  Wallet,
  ShieldCheck,
  Globe,
  Bell,
  Search,
  Settings,
  Users,
  LogOut,
  UploadCloud
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

// roles: undefined = visible to all authenticated users
// roles: ['VENDOR'] = only vendors
// roles: ['ADMIN'] = only admins (any non-vendor)
const NAV_ITEMS = [
  { label: 'Dashboard',          href: '/',              icon: BarChart3,   roles: ['ADMIN'] },
  { label: 'Departments',        href: '/departments',   icon: Building2,   roles: ['ADMIN'] },
  { label: 'Vendors',            href: '/vendors',       icon: Briefcase,   roles: ['ADMIN'] },
  { label: 'Budget Allocation',  href: '/budgets',       icon: Wallet,      roles: ['ADMIN'] },
  { label: 'Project Proposals',  href: '/projects',      icon: Briefcase,   roles: ['ADMIN'] },
  { label: 'Project Pipelines',  href: '/procurements',  icon: Briefcase,   roles: ['ADMIN'] },
  { label: 'Fund Releases',      href: '/funds',         icon: Wallet,      roles: ['ADMIN'] },
  { label: 'Contractor Portal',  href: '/vendor-portal', icon: UploadCloud, roles: ['ADMIN', 'VENDOR'] },
  { label: 'Audit Ledger',       href: '/ledger',        icon: ShieldCheck, roles: ['ADMIN'] },
  { label: 'Public Transparency',href: '/public',        icon: Globe,       roles: ['ADMIN', 'VENDOR'] },
  { label: 'Users',              href: '/users',         icon: Users,       roles: ['ADMIN'] },
  { label: 'Settings',           href: '/settings',      icon: Settings,    roles: ['ADMIN', 'VENDOR'] },
];

function getUserRoleGroup(role: string): 'ADMIN' | 'VENDOR' {
  return role === 'VENDOR' ? 'VENDOR' : 'ADMIN';
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, isLoading } = useAuth();

  if (isLoading) {
    return <div className="h-screen w-screen flex items-center justify-center bg-[#0a0a0f] text-white">Loading...</div>;
  }

  // Do not render the sidebar for public, login, register, or the unauthenticated index
  if (pathname === '/login' || pathname === '/register' || pathname.startsWith('/public') || (pathname === '/' && !user)) {
    return <main className="min-h-screen bg-[#0a0a0f] text-white">{children}</main>;
  }

  const roleGroup = getUserRoleGroup(user?.role || 'ADMIN');
  const visibleNavItems = NAV_ITEMS.filter(item => item.roles.includes(roleGroup));

  // Determine current page title
  const currentNav = visibleNavItems.find(item =>
    item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
  );

  // Vendor-specific accent color
  const isVendor = roleGroup === 'VENDOR';
  const accentClass = isVendor ? 'text-accent-purple' : 'text-accent-cyan';
  const activeBgClass = isVendor ? 'bg-accent-purple/10 text-accent-purple border border-accent-purple/20' : 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/20';

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0a0f]">
      {/* Sidebar */}
      <aside className="w-[280px] bg-white/5 backdrop-blur-md border-r border-white/10 flex flex-col py-6 z-20">
        <div className="flex items-center gap-3 px-6 pb-8 border-b border-white/10 mb-4">
          <ShieldCheck size={28} className={accentClass} />
          <h2 className="font-outfit text-xl font-bold tracking-tight text-white">
            <span className={accentClass}>Cadena</span>LGU
          </h2>
        </div>

        {isVendor && (
          <div className="mx-4 mb-4 px-3 py-2 rounded-lg bg-accent-purple/5 border border-accent-purple/20">
            <p className="text-[10px] uppercase tracking-wider text-accent-purple font-semibold">Contractor Portal</p>
            <p className="text-xs text-secondary truncate mt-0.5">{user?.name}</p>
          </div>
        )}

        <nav className="flex flex-col gap-2 px-4 flex-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-4 px-4 py-3.5 rounded-lg font-medium text-[15px] transition-all
                  ${isActive
                    ? activeBgClass
                    : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto mx-4 p-4 bg-black/30 rounded-lg border border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center font-bold text-white shadow-lg ${isVendor ? 'bg-gradient-to-br from-accent-purple to-accent-blue' : 'bg-gradient-to-br from-accent-blue to-accent-purple'}`}>
              {user?.name ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : '?'}
            </div>
            <div className="flex flex-col truncate">
              <span className="text-sm font-semibold text-white truncate">{user?.name || 'Unknown User'}</span>
              <span className={`text-xs truncate ${accentClass}`}>{user?.role || 'Loading...'}</span>
            </div>
          </div>
          <button onClick={logout} className="p-2 text-gray-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 rounded-lg shrink-0" title="Sign Out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Topbar */}
        <header className="h-[70px] bg-[#0a0a0f]/80 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-8 z-10 sticky top-0">
          <div className="text-xl font-semibold text-white flex items-center gap-2">
            {currentNav ? currentNav.label : 'Overview'}
          </div>

          <div className="flex items-center gap-4">
            <button className="text-gray-400 hover:text-white transition-colors p-2">
              <Search size={20} />
            </button>
            <button className="text-gray-400 hover:text-white transition-colors p-2 relative">
              <Bell size={20} />
              <span className="absolute top-1 right-2 w-2 h-2 bg-pink-500 rounded-full animate-pulse"></span>
            </button>
          </div>
        </header>

        {/* Dynamic Content */}
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          <div className="max-w-[1400px] mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
