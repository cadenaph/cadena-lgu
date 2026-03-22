'use client';

import { useState, FormEvent } from 'react';
import { ShieldCheck, Building2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import Link from 'next/link';

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [vendorType, setVendorType] = useState('Supplier');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, company_name: companyName, registration_number: registrationNumber, vendor_type: vendorType })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setSuccess(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center relative overflow-hidden py-12">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent-purple/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-lg relative z-10 px-4">

        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-2xl mb-6 shadow-accent-purple/20">
            <Building2 size={34} className="text-accent-purple" />
          </div>
          <h1 className="font-outfit text-3xl font-bold tracking-tight text-white mb-2">
            Contractor <span className="text-accent-purple">Registration</span>
          </h1>
          <p className="text-secondary text-sm text-center max-w-sm">
            Register your company to participate in LGU procurement. A government official will review and approve your account.
          </p>
        </div>

        <div className="glass-panel p-8 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl animate-scale-in origin-bottom">

          {success ? (
            <div className="flex flex-col items-center text-center py-6 animate-fade-in space-y-4">
              <div className="w-16 h-16 rounded-full bg-accent-green/10 border border-accent-green/30 flex items-center justify-center mb-2">
                <CheckCircle2 size={32} className="text-accent-green" />
              </div>
              <h2 className="text-xl font-bold font-outfit">Registration Submitted!</h2>
              <p className="text-secondary text-sm max-w-xs">
                Your company has been registered. A government administrator will review and approve your account before you can access the portal.
              </p>
              <div className="pt-2 w-full">
                <Link href="/login">
                  <Button className="w-full"><ArrowLeft size={16} className="mr-2" /> Back to Login</Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-6 p-4 rounded-xl bg-accent-danger/10 border border-accent-danger/30 text-accent-danger text-sm font-medium animate-fade-in">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="pb-2 border-b border-white/10 mb-4">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider">Company Information</p>
                </div>

                <Input
                  label="Company / Business Name"
                  id="companyName"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  placeholder="e.g. ABC Construction Corp."
                  required
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="SEC / DTI Registration No."
                    id="registrationNumber"
                    value={registrationNumber}
                    onChange={e => setRegistrationNumber(e.target.value)}
                    placeholder="e.g. CS200012345"
                    required
                  />
                  <Select
                    label="Business Type"
                    id="vendorType"
                    value={vendorType}
                    onChange={e => setVendorType(e.target.value)}
                    options={[
                      { value: 'Supplier', label: 'Supplier' },
                      { value: 'Contractor', label: 'Contractor' },
                      { value: 'Consultant', label: 'Consultant' },
                    ]}
                  />
                </div>

                <div className="pt-2 pb-2 border-b border-white/10 mt-4 mb-2">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider">Login Credentials</p>
                </div>

                <Input
                  type="email"
                  label="Email Address"
                  id="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="company@email.com"
                  required
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    type="password"
                    label="Password"
                    id="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <Input
                    type="password"
                    label="Confirm Password"
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>

                <div className="pt-2">
                  <Button type="submit" className="w-full py-5 text-[15px]" isLoading={loading}>
                    <ShieldCheck size={18} className="mr-2" /> Submit Registration
                  </Button>
                </div>
              </form>

              <div className="mt-6 text-center">
                <Link href="/login" className="text-sm text-secondary hover:text-white transition-colors flex items-center justify-center gap-2">
                  <ArrowLeft size={14} /> Already registered? Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
