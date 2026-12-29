import { useState } from 'react';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  errorMessage: string | null;
}

export function LoginScreen({ onSignIn, errorMessage }: LoginScreenProps) {
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleClick = async (): Promise<void> => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 mb-6">
          <BrandLogo size={52} />
        </div>

        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 mb-2">
          Sign in to OpenNote
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600 mb-8">
          Continue with your Google account to submit feedback, track your ID, and explore live
          board insights.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 text-left rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800 mb-5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={isSigningIn}
          className={`w-full h-12 inline-flex items-center justify-center gap-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${
            isSigningIn
              ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-wait'
              : 'bg-white border-slate-300 text-slate-900 hover:bg-slate-50 hover:border-slate-400'
          }`}
        >
          {/* Crisp Google 'G' mark */}
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <div className="mt-7 pt-6 border-t border-slate-100 space-y-2.5 text-left text-xs text-slate-600">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your Gmail is used only to verify access. It is never displayed or saved with your
              feedback messages.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Every submission stays anonymous and receives a private tracking ID.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
