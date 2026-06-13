import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, User, Database, Moon, Sun, Search, Bell } from 'lucide-react';

export default function Navbar({ activeDatasetName, onToggleSidebar, isSidebarCollapsed }) {
  const { user, logout } = useAuth();
  
  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="flex items-center gap-3">
        {/* Logo and Platform Name */}
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white font-semibold text-sm">
            Q
          </div>
          <span className="font-semibold text-zinc-900 tracking-tight text-md font-display">Querywallah</span>
        </div>

        {/* Divider */}
        <span className="h-4 w-px bg-zinc-200"></span>

        {/* Current Dataset Workspace Name */}
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 bg-zinc-50 border border-zinc-200/60 px-2 py-1 rounded-md">
          <Database className="h-3 w-3 text-zinc-400" />
          <span className="font-medium max-w-[150px] truncate">
            {activeDatasetName || 'No Dataset Selected'}
          </span>
        </div>
      </div>

      {/* Right Navbar Utility Controls */}
      <div className="flex items-center gap-4">
        {/* Mock Search */}
        <div className="relative hidden sm:block">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search queries, reports..."
            className="w-56 rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition-all focus:border-zinc-400 focus:bg-white"
          />
        </div>

        {/* Notifications and theme placeholder */}
        <button className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600 transition-colors">
          <Bell className="h-4 w-4" />
        </button>

        {/* User profile dropdown */}
        <div className="flex items-center gap-2 border-l border-zinc-200 pl-4">
          <div className="flex items-center gap-2.5">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="h-7 w-7 rounded-full border border-zinc-200"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700">
                {user?.name ? user.name[0].toUpperCase() : 'U'}
              </div>
            )}
            <div className="hidden md:block text-left">
              <p className="text-xs font-medium text-zinc-700 leading-tight">{user?.name}</p>
              <p className="text-[10px] text-zinc-400 leading-none">{user?.email}</p>
            </div>
          </div>

          <button
            onClick={logout}
            title="Log Out"
            className="ml-2 rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
