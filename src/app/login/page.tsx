'use client';

import { useState, FormEvent } from 'react';
import { ShieldCheck, KeyRound, LogIn } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<'LOGIN' | 'FORCE_RESET'>('LOGIN');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Login State
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Reset State
  const [userId, setUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      if (data.user.requires_password_change) {
        setUserId(data.user.id);
        setStep('FORCE_RESET');
      } else {
        login(data.user); // AuthContext.login handles redirect based on role
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, currentPassword: password, newPassword })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update password');
      }

      // Password updated successfully, force a re-login to get the clean token/session
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password: newPassword })
      });
      const loginData = await loginRes.json();
      
      if (loginRes.ok) {
        login(loginData.user);
        router.push('/');
      } else {
        throw new Error('Failed cross-login after reset. Please log in again manually.');
      }
      
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent-blue/5 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="w-full max-w-md relative z-10 px-4">
        
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-2xl mb-6 shadow-accent-cyan/20">
            <ShieldCheck size={36} className="text-accent-cyan" />
          </div>
          <h1 className="font-outfit text-3xl font-bold tracking-tight text-white mb-2">
            <span className="text-accent-cyan">Cadena</span>LGU
          </h1>
          <p className="text-secondary text-sm text-center">
            Immutable Budget Transparency & Procurement Monitoring
          </p>
        </div>

        <div className="glass-panel p-8 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl animate-scale-in origin-bottom">
          
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-sm font-medium animate-fade-in">
              {error}
            </div>
          )}

          {step === 'LOGIN' ? (
            <>
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-4">
                  <Input 
                    label="Email or Mobile Number" 
                    id="identifier" 
                    autoComplete="username"
                    value={identifier} 
                    onChange={e => setIdentifier(e.target.value)} 
                    required 
                  />
                  <Input 
                    type="password" 
                    label="Password" 
                    id="password" 
                    autoComplete="current-password"
                    value={password} 
                    onChange={e => setPassword(e.target.value)} 
                    required 
                  />
                </div>
                
                <Button type="submit" className="w-full py-6 mt-4 text-[15px]" isLoading={loading}>
                  <LogIn size={18} className="mr-2" /> Access Dashboard
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/10 text-center">
                <p className="text-xs text-muted mb-3">Are you a contractor or supplier?</p>
                <a
                  href="/register"
                  className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl border border-accent-purple/30 bg-accent-purple/5 text-accent-purple text-sm font-medium hover:bg-accent-purple/10 transition-colors"
                >
                  Register as Contractor / Vendor
                </a>
              </div>
            </>
          ) : (
            <form onSubmit={handleReset} className="space-y-5 animate-fade-in">
              <div className="p-4 bg-accent-warning/10 border border-accent-warning/20 rounded-xl mb-6">
                <div className="flex items-center gap-2 text-accent-warning font-bold mb-2">
                  <KeyRound size={16} /> Security Requirement
                </div>
                <p className="text-xs text-accent-warning/90 leading-relaxed">
                  You are using a default or system-generated password. You must update your password before accessing the system.
                </p>
              </div>

              <div className="space-y-4">
                <Input 
                  type="password" 
                  label="New Password" 
                  id="newPassword" 
                  value={newPassword} 
                  onChange={e => setNewPassword(e.target.value)} 
                  required 
                  minLength={8}
                />
                <Input 
                  type="password" 
                  label="Confirm New Password" 
                  id="confirmPassword" 
                  value={confirmPassword} 
                  onChange={e => setConfirmPassword(e.target.value)} 
                  required 
                  minLength={8}
                />
              </div>

              <div className="pt-2 flex gap-3">
                <Button type="button" variant="ghost" onClick={() => { setStep('LOGIN'); setPassword(''); }} disabled={loading} className="w-1/3">
                  Back
                </Button>
                <Button type="submit" className="w-2/3" isLoading={loading}>
                  Update & Login
                </Button>
              </div>
            </form>
          )}

        </div>

        <div className="mt-8 text-center text-xs text-muted font-mono">
          System Core Node running securely on Cosmos SDK
        </div>

        <div className="mt-4 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-accent-cyan transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            View Public Transparency Portal
          </a>
        </div>

      </div>
    </div>
  );
}
