import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, Lock, Mail, User, ArrowRight } from 'lucide-react';

export default function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      return setError('Please fill in all fields');
    }
    if (password.length < 6) {
      return setError('Password must be at least 6 characters');
    }
    setError('');
    setLoading(true);
    
    const result = await register(name, email, password);
    setLoading(false);

    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-white font-bold text-lg">
            Q
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 font-display">
            Create your Querywallah account
          </h2>
          <p className="mt-1.5 text-xs text-zinc-500">
            Start querying your files inside secure isolated sandboxes.
          </p>
        </div>

        {/* Form Error Alert */}
        {error && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          {/* Name field */}
          <div className="space-y-1">
            <label htmlFor="name" className="text-xs font-medium text-zinc-700">
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                className="w-full rounded-md border border-zinc-200 py-2 pl-10 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition-all focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
              />
            </div>
          </div>

          {/* Email field */}
          <div className="space-y-1">
            <label htmlFor="email" className="text-xs font-medium text-zinc-700">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-md border border-zinc-200 py-2 pl-10 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition-all focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
              />
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-1">
            <label htmlFor="password" className="text-xs font-medium text-zinc-700">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                required
                className="w-full rounded-md border border-zinc-200 py-2 pl-10 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition-all focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
              />
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-zinc-900 py-2 text-xs font-semibold text-white transition-all hover:bg-zinc-800 focus:outline-none disabled:bg-zinc-300"
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* Footer */}
        <div className="text-center pt-2">
          <p className="text-xs text-zinc-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-zinc-900 hover:underline">
              Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
