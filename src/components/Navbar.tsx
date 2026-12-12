import React from 'react';

interface NavbarProps {
  activeRoute: 'public' | 'admin';
  onNavigate: (route: 'public' | 'admin', sectionId?: string) => void;
  onOpenContact: () => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeRoute,
  onNavigate,
  onOpenContact,
  onPrimaryAction,
  primaryActionLabel,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0F172A] text-white shadow-sm">
      <div className="max-w-[1040px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('public');
          }}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
        >
          GNB Mentor
        </a>

        {/* Zone 2: Clean single-line links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          {activeRoute === 'public' ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('public', 'entry-form')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lucky Draw
              </button>
              <button
                type="button"
                onClick={onOpenContact}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Contact Us
              </button>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('admin');
                }}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                Admin Login
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('admin', 'draw-stage')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lucky Draw
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin', 'participants-table')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Users &amp; CSV
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin', 'draw-history')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Winners Log
              </button>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('public');
                }}
                className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                Public Form
              </a>
            </>
          )}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-xs font-bold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            {primaryActionLabel}
          </button>
        </div>
      </div>
    </header>
  );
};
