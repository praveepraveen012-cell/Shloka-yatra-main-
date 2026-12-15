import React, { useState } from 'react';
import { useClerkAuth } from '../context/ClerkAuthProvider';

export default function SocialAuthButtons({
  redirectUrl = '/account',
  onError,
  compactRow = false,
  intent = 'register',
}) {
  const { signInWithGoogle, signInWithFacebook, signInWithLinkedIn } = useClerkAuth();
  const [activeProvider, setActiveProvider] = useState(null);

  const handleSocialClick = async (providerKey, handler) => {
    setActiveProvider(providerKey);
    if (onError) onError('');
    try {
      sessionStorage.setItem('shlloka_oauth_intent', intent);
      await handler(redirectUrl);
    } catch (err) {
      const msg =
        err?.errors?.[0]?.longMessage ||
        err?.errors?.[0]?.message ||
        err?.message ||
        'Social sign-in was cancelled or failed. Please try again.';
      if (onError) onError(msg);
    } finally {
      setActiveProvider(null);
    }
  };

  return (
    <div className="mb-6">
      <div
        className={
          compactRow
            ? 'grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4'
            : 'space-y-2.5 mb-4'
        }
      >
        <button
          type="button"
          disabled={Boolean(activeProvider)}
          aria-label="Continue with Google"
          onClick={() => handleSocialClick('google', signInWithGoogle)}
          className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          <span className="truncate">
            {activeProvider === 'google'
              ? 'Connecting...'
              : compactRow
              ? 'Google'
              : 'Continue with Google'}
          </span>
        </button>

        <button
          type="button"
          disabled={Boolean(activeProvider)}
          aria-label="Continue with Facebook"
          onClick={() => handleSocialClick('facebook', signInWithFacebook)}
          className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#1877F2" d="M22.7 12c0-5.9-4.8-10.7-10.7-10.7S1.3 6.1 1.3 12c0 5.3 3.9 9.7 9 10.5v-7.4H7.6V12h2.7V9.6c0-2.7 1.6-4.2 4-4.2 1.2 0 2.4.2 2.4.2v2.6h-1.3c-1.3 0-1.7.8-1.7 1.7V12h2.9l-.5 3.1h-2.4v7.4c5.1-.8 9-5.2 9-10.5z" />
          </svg>
          <span className="truncate">
            {activeProvider === 'facebook'
              ? 'Connecting...'
              : compactRow
              ? 'Facebook'
              : 'Continue with Facebook'}
          </span>
        </button>

        <button
          type="button"
          disabled={Boolean(activeProvider)}
          aria-label="Continue with LinkedIn"
          onClick={() => handleSocialClick('linkedin', signInWithLinkedIn)}
          className={`w-full h-11 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 ${
            compactRow ? 'min-[420px]:col-span-2 sm:col-span-1' : ''
          }`}
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#0A66C2" d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.3 18.3H5.7V9.9h2.6v8.4zM7 8.8a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11.3 9.5h-2.6v-4.1c0-1 0-2.2-1.4-2.2s-1.6 1.1-1.6 2.2v4.1h-2.6V9.9h2.5v1.1h.1c.3-.7 1.2-1.4 2.5-1.4 2.6 0 3.1 1.7 3.1 4v4.7z" />
          </svg>
          <span className="truncate">
            {activeProvider === 'linkedin'
              ? 'Connecting...'
              : compactRow
              ? 'LinkedIn'
              : 'Continue with LinkedIn'}
          </span>
        </button>
      </div>

      <div className="relative flex items-center py-1.5">
        <div className="flex-grow border-t border-slate-200" />
        <span className="shrink mx-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Or continue with email
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>
    </div>
  );
}
