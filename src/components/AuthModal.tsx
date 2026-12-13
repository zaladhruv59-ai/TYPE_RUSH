import React, { useState } from 'react';
import { Cloud, X } from 'lucide-react';
import type { UserProfile } from '../types/game';
import { loginAccount, registerAccount } from '../services/api';
import { signInWithFirebaseGoogle } from '../services/firestoreService';

interface AuthModalProps {
  onSuccess: (profile: UserProfile) => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess, onClose }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithFirebaseGoogle();
    setSubmitting(false);
    if (res.error || !res.profile) {
      setError(res.error || 'Google sign-in failed.');
      return;
    }
    onSuccess(res.profile);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res =
      mode === 'register'
        ? await registerAccount({ email, password, username })
        : await loginAccount({ email, password });

    setSubmitting(false);
    if (res.error || !res.profile) {
      setError(res.error || 'Authentication failed.');
      return;
    }
    onSuccess(res.profile);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Driver Account"
      className="fixed inset-0 z-40 bg-[#17191D]/88 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#24272C] border border-[#363B44] rounded-md p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display font-bold text-3xl text-white leading-none">
              {mode === 'register' ? 'CREATE DRIVER ACCOUNT' : 'DRIVER SIGN IN'}
            </h2>
            <p className="text-xs text-[#A5A9B0] mt-1.5">
              Save your car customization, exclusive decals, race history, and verified global rankings.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close account modal"
            onClick={onClose}
            className="h-8 w-8 rounded bg-[#17191D] text-[#A5A9B0] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cloud Google Sign-In */}
        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignIn}
          className="w-full h-11 rounded-md bg-white hover:bg-[#F1F3F5] text-[#17191D] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Cloud className="w-4 h-4 text-[#FF6B2C]" />
          <span>Continue with Google (Cloud Sync)</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#A5A9B0]">
          <div className="h-px flex-1 bg-[#343942]" />
          <span>or email &amp; password</span>
          <div className="h-px flex-1 bg-[#343942]" />
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1 bg-[#17191D] p-1 rounded-md">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`h-9 rounded text-xs font-semibold cursor-pointer ${
              mode === 'register' ? 'bg-[#FF6B2C] text-white' : 'text-[#A5A9B0] hover:text-white'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`h-9 rounded text-xs font-semibold cursor-pointer ${
              mode === 'login' ? 'bg-[#FF6B2C] text-white' : 'text-[#A5A9B0] hover:text-white'
            }`}
          >
            Sign In
          </button>
        </div>

        {error && (
          <div className="bg-[#E5484D]/15 border border-[#E5484D]/50 rounded px-3.5 py-2.5 text-xs text-white">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-username" className="block text-xs text-[#A5A9B0] mb-1">
                Unique Driver Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={2}
                maxLength={22}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. ApexDriver"
                className="w-full h-10 px-3 rounded-md bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs text-[#A5A9B0] mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="driver@example.com"
              className="w-full h-10 px-3 rounded-md bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs text-[#A5A9B0] mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-10 px-3 rounded-md bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
