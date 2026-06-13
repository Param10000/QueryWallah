import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  BarChart2, 
  UploadCloud, 
  History, 
  FileText, 
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function Sidebar({ isCollapsed, onToggle }) {
  const menuItems = [
    { name: 'Workspace', path: '/', icon: BarChart2 },
    { name: 'Upload Dataset', path: '/upload', icon: UploadCloud },
    { name: 'Query History', path: '/history', icon: History },
    { name: 'Saved Reports', path: '/reports', icon: FileText },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <aside 
      className={`fixed bottom-0 top-14 left-0 z-20 flex flex-col border-r border-zinc-200 bg-white transition-all duration-300 ${
        isCollapsed ? 'w-14' : 'w-56'
      }`}
    >
      {/* Navigation Menu */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Sidebar Footer with collapse button */}
      <div className="border-t border-zinc-100 p-3 flex flex-col gap-2">
        <button
          onClick={onToggle}
          className="flex w-full items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-700 transition-all shadow-xs"
        >
          {isCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <div className="flex items-center gap-2 text-[10px] font-medium">
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Collapse Sidebar</span>
            </div>
          )}
        </button>

        {!isCollapsed && (
          <div className="flex items-center gap-2 rounded-md bg-zinc-50 p-2.5 text-[10px] text-zinc-400">
            <HelpCircle className="h-3.5 w-3.5 text-zinc-400" />
            <span className="leading-tight">Need help? Read documentation.</span>
          </div>
        )}
      </div>
    </aside>
  );
}
