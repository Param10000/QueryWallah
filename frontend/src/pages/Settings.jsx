import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE, useAuth } from '../context/AuthContext';
import { User, Mail, Shield, AlertCircle, CheckCircle, Database } from 'lucide-react';

export default function Settings() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const res = await axios.get(`${API_BASE}/health`);
        setHealth(res.data);
      } catch (err) {
        console.error('Backend health check failed:', err);
        setHealth({ status: 'unreachable', database: 'disconnected' });
      }
    };
    fetchHealth();
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 font-display">Settings</h1>
        <p className="text-xs text-zinc-500">Manage your profile, view platform security policies, and check system health.</p>
      </div>

      <div className="space-y-6">
        {/* Profile Details Card */}
        <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-xs">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Account Profile</h3>
          
          <div className="flex flex-col sm:flex-row items-center gap-4 border-b border-zinc-100 pb-4 mb-4">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="h-12 w-12 rounded-full border border-zinc-200"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-lg font-semibold text-zinc-700">
                {user?.name ? user.name[0].toUpperCase() : 'U'}
              </div>
            )}
            
            <div className="text-center sm:text-left">
              <h4 className="text-sm font-semibold text-zinc-800">{user?.name}</h4>
              <p className="text-xs text-zinc-400">User ID: {user?.id || user?._id}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 text-xs text-zinc-600">
              <User className="h-4 w-4 text-zinc-400 shrink-0" />
              <div className="flex-1">
                <span className="font-medium">Full Name:</span> {user?.name}
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-600">
              <Mail className="h-4 w-4 text-zinc-400 shrink-0" />
              <div className="flex-1">
                <span className="font-medium">Email Address:</span> {user?.email}
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-600">
              <Shield className="h-4 w-4 text-zinc-400 shrink-0" />
              <div className="flex-1">
                <span className="font-medium">Authorization Scope:</span> Full Multi-Tenant Dataset Sandbox Isolation
              </div>
            </div>
          </div>
        </div>

        {/* System & Connection Status */}
        <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-xs">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">System Health Status</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Backend Health */}
            <div className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 bg-zinc-50/50">
              {health?.status === 'healthy' ? (
                <CheckCircle className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="text-xs font-bold text-zinc-700">Analytics API Server</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  Status: <span className={health?.status === 'healthy' ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                    {health?.status || 'checking...'}
                  </span>
                </p>
                <p className="text-[9px] text-zinc-400 mt-0.5">Running on http://localhost:5000</p>
              </div>
            </div>

            {/* MongoDB Health */}
            <div className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 bg-zinc-50/50">
              {health?.database === 'connected' ? (
                <CheckCircle className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="text-xs font-bold text-zinc-700">Metadata Database (MongoDB)</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">
                  Connection: <span className={health?.database === 'connected' ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                    {health?.database || 'checking...'}
                  </span>
                </p>
                <p className="text-[9px] text-zinc-400 mt-0.5">Stores user info, query logs, saved reports</p>
              </div>
            </div>
          </div>
        </div>

        {/* OpenRouter API key alert warning */}
        <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-xs">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">AI Layer Configuration</h3>
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Required Environment Settings</p>
              <p className="leading-relaxed text-[11px] text-amber-700">
                Querywallah converts your English, Hindi, and Hinglish queries into database-executable SQL using <strong>Gemini via OpenRouter</strong>.
                If you encounter AI compilation errors, verify that <code>OPENROUTER_API_KEY</code> has been populated in the backend <code>.env</code> file.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
