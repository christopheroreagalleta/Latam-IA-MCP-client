import React from 'react';
import { AppUser } from '../types';
import { LogoutIcon } from '../constants';

interface HeaderProps {
  user: AppUser | null;
  signOut: () => Promise<void>;
}

const Header: React.FC<HeaderProps> = ({ user, signOut }) => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-col">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#173A82]">
            <span className="h-2 w-2 rounded-full bg-[#39AC60] shadow-[0_0_8px_#39AC60]" />
            <span>LATAM IA · Universal MCP Client (BYT)</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            MCP Workspace
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="https://christopheroreagalleta.is-a.dev/school/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#173A82] hover:text-[#173A82] transition-colors"
          >
            📚 School of Thought
          </a>
          <a
            href="https://github.com/christopheroreagalleta/wrapper_learning"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#173A82] hover:text-[#173A82] transition-colors hidden sm:inline-flex"
          >
            🔌 Memory MCP
          </a>
          {user && (
            <button
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors"
              aria-label="Logout"
            >
              <LogoutIcon className="h-4 w-4" />
              Logout
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
