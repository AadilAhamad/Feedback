import { BrandLogo } from './BrandLogo';
import type { AppView } from '../types/feedback';

interface HeaderProps {
  activeView: AppView;
  isAuthorizedAdmin: boolean;
  onSelectView: (view: AppView) => void;
  onWriteClick: () => void;
}

const BASE_NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'board', label: 'Board' },
  { view: 'track', label: 'Track ID' },
  { view: 'analytics', label: 'Analytics' },
];

export function Header({
  activeView,
  isAuthorizedAdmin,
  onSelectView,
  onWriteClick,
}: HeaderProps) {
  const navItems = isAuthorizedAdmin
    ? [...BASE_NAV_ITEMS, { view: 'admin' as AppView, label: 'Admin' }]
    : BASE_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => onSelectView('board')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 rounded-sm"
        >
          <BrandLogo size={28} />
          <span>OpenNote</span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onSelectView(item.view)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-teal-800 border-teal-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onWriteClick}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            Write Feedback
          </button>
        </div>
      </div>

      {/* Compact single-row mobile navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-200 px-4 py-1.5 flex items-center gap-1 overflow-x-auto bg-slate-50"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onSelectView(item.view)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-white text-teal-800 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
