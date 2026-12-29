import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface WelcomeSplashProps {
  onComplete: () => void;
}

const AUTO_DISMISS_MS = 2600;
const FADE_DURATION_MS = 420;

export function WelcomeSplash({ onComplete }: WelcomeSplashProps) {
  const [isLeaving, setIsLeaving] = useState(false);

  const dismiss = (): void => {
    setIsLeaving(true);
  };

  useEffect(() => {
    if (isLeaving) {
      const fadeTimer = window.setTimeout(onComplete, FADE_DURATION_MS);
      return () => window.clearTimeout(fadeTimer);
    }

    const autoTimer = window.setTimeout(() => {
      setIsLeaving(true);
    }, AUTO_DISMISS_MS);

    return () => window.clearTimeout(autoTimer);
  }, [isLeaving, onComplete]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to OpenNote"
      onClick={dismiss}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 px-6 text-center transition-opacity duration-400 ease-out cursor-pointer ${
        isLeaving ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        className={`flex flex-col items-center max-w-sm transition-transform duration-400 ease-out ${
          isLeaving ? 'scale-95' : 'scale-100'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Elevated clean white emblem tile */}
        <div className="mb-7 flex items-center justify-center w-28 h-28 rounded-3xl bg-white border border-slate-200 shadow-sm splash-logo-enter">
          <BrandLogo size={72} />
        </div>

        <h1 className="font-display text-4xl font-semibold tracking-tight text-slate-900 mb-3 splash-text-enter">
          OpenNote
        </h1>

        <p className="text-[15px] leading-relaxed text-slate-600 mb-8 splash-text-enter">
          An open, anonymous board where honest feedback turns into better ideas.
        </p>

        <button
          type="button"
          onClick={dismiss}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 splash-text-enter"
        >
          Open Board
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Subtle progress bar indicating automatic transition */}
        <div className="mt-7 w-28 h-0.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
          <div className="h-full bg-teal-700 origin-left splash-progress-fill" />
        </div>
      </div>
    </div>
  );
}
