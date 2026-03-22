'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export interface User {
  id: string;
  name: string;
  role: string;
  vendor_id?: string;
  requires_password_change?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (userData: User) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Routes accessible to the VENDOR role
const VENDOR_ALLOWED_PREFIXES = ['/vendor-portal', '/public', '/settings'];
// Routes that never require auth
const PUBLIC_ROUTES = ['/login', '/register', '/public', '/'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const storedUser = localStorage.getItem('egovchain_user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname) || pathname.startsWith('/api/');
    const isVendorAllowed = VENDOR_ALLOWED_PREFIXES.some(p => pathname.startsWith(p));

    if (!user && !isPublicRoute) {
      // Unauthenticated — redirect to login
      router.push('/login');
    } else if (user && (pathname === '/login' || pathname === '/register')) {
      // Logged-in user on login/register pages only → redirect to their home
      // (Do NOT redirect away from /public or / — those are always accessible)
      const home = user.role === 'VENDOR' ? '/vendor-portal' : '/';
      router.push(home);
    } else if (user && user.role === 'VENDOR' && !isVendorAllowed) {
      // Vendor trying to access an admin-only route → redirect to portal
      router.push('/vendor-portal');
    }
  }, [user, pathname, isLoading, router]);

  const login = (userData: User) => {
    localStorage.setItem('egovchain_user', JSON.stringify(userData));
    setUser(userData);
    // Redirect based on role
    const home = userData.role === 'VENDOR' ? '/vendor-portal' : '/';
    router.push(home);
  };

  const logout = async () => {
    localStorage.removeItem('egovchain_user');
    setUser(null);
    // Clear the server-side httpOnly session cookie
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
