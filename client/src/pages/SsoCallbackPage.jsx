import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HandleSSOCallback } from '@clerk/react';
import { useClerkAuth } from '../context/ClerkAuthProvider';

export default function SsoCallbackPage() {
  const { isClerkEnabled } = useClerkAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const errorParam =
    searchParams.get('error_description') ||
    searchParams.get('error_reason') ||
    searchParams.get('error');

  useEffect(() => {
    const returnPath =
      sessionStorage.getItem('shlloka_oauth_intent') === 'register'
        ? '/become-a-member'
        : '/login';
    if (!isClerkEnabled) {
      navigate(`${returnPath}?notice=oauth_unavailable`, { replace: true });
    } else if (errorParam) {
      sessionStorage.removeItem('shlloka_oauth_intent');
      navigate(`${returnPath}?notice=${encodeURIComponent(errorParam)}`, { replace: true });
    }
  }, [isClerkEnabled, errorParam, navigate]);

  if (!isClerkEnabled) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex flex-col items-center justify-center p-6 text-center">
      <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full shadow-sm">
        <div className="w-10 h-10 border-4 border-[#101D35]/20 border-t-[#D9A441] rounded-full animate-spin mx-auto mb-4" />
        <h2 className="font-heading text-lg font-bold text-[#101D35]">Completing Sign-In...</h2>
        <p className="text-sm text-slate-600 mt-1">Verifying your account with Shloka Yatra.</p>
        <HandleSSOCallback
          navigateToApp={({ decorateUrl }) => {
            const destination = decorateUrl ? decorateUrl('/account') : '/account';
            if (destination.startsWith('http')) {
              window.location.href = destination;
              return;
            }
            navigate(destination, { replace: true });
          }}
          navigateToSignIn={() => navigate('/login', { replace: true })}
          navigateToSignUp={() => navigate('/become-a-member', { replace: true })}
        />
        <button
          type="button"
          onClick={() => navigate('/login', { replace: true })}
          className="mt-5 text-xs font-medium text-slate-500 hover:text-[#101D35] underline"
        >
          Cancel and return to sign in
        </button>
      </div>
    </div>
  );
}
