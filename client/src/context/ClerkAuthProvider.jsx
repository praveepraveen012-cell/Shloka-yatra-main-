import React, { createContext, useContext, useEffect, useState } from 'react';
import { ClerkProvider, useAuth, useUser, useClerk, useSignIn, useSignUp } from '@clerk/react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { recordSocialRegistrationPref } from '../utils/authPreferences';

const ClerkAuthContext = createContext(null);

const rawPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';
const isClerkKeyValid =
  rawPublishableKey &&
  (rawPublishableKey.startsWith('pk_test_') || rawPublishableKey.startsWith('pk_live_')) &&
  !rawPublishableKey.includes('placeholder');

// Internal sync component that runs inside ClerkProvider when valid
function ClerkSyncInner({ children }) {
  const { getToken } = useAuth();
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut: clerkSignOut } = useClerk();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const navigate = useNavigate();

  const [syncedMember, setSyncedMember] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('shlloka_member_user') || 'null');
    } catch {
      return null;
    }
  });
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    if (!isLoaded) return;

    if (isSignedIn && user) {
      const primaryEmailObj = user.primaryEmailAddress;
      const email = primaryEmailObj?.emailAddress;
      if (!email) {
        setSyncError(
          'Your social provider did not provide an email address. Please grant email permission or register with Email & Password.'
        );
        localStorage.removeItem('shlloka_member_token');
        localStorage.removeItem('shlloka_member_user');
        setSyncedMember(null);
        if (clerkSignOut) {
          clerkSignOut().catch(() => {});
        }
        return;
      }

      const emailVerified = primaryEmailObj?.verification?.status === 'verified';
      const externalProvider = user.externalAccounts?.[0]?.provider || 'clerk';

      const oauthIntent = sessionStorage.getItem('shlloka_oauth_intent') || 'register';
      const clerkPayload = {
        clerkId: user.id,
        email,
        emailVerified,
        provider: externalProvider,
        intent: oauthIntent,
        firstName: user.firstName || 'Devotee',
        lastName: user.lastName || '',
        avatarUrl: user.imageUrl || null,
        mobile: user.primaryPhoneNumber?.phoneNumber || null,
      };

      let cancelled = false;
      setSyncing(true);
      setSyncError('');
      (async () => {
        try {
          const clerkToken = await getToken();
          if (!clerkToken) {
            throw new Error('Clerk session token unavailable.');
          }
          const res = await api.syncClerkMember(clerkPayload, clerkToken);
          sessionStorage.removeItem('shlloka_oauth_intent');
          if (!cancelled && res?.member && res?.token) {
            localStorage.setItem('shlloka_member_token', res.token);
            localStorage.setItem('shlloka_member_user', JSON.stringify(res.member));
            recordSocialRegistrationPref(externalProvider);
            setSyncedMember(res.member);
          }
        } catch (err) {
          console.warn('Clerk DB sync note:', err.message);
          sessionStorage.removeItem('shlloka_oauth_intent');
          if (!cancelled) {
            setSyncError(err.message || 'Unable to synchronize your member account.');
            localStorage.removeItem('shlloka_member_token');
            localStorage.removeItem('shlloka_member_user');
            setSyncedMember(null);
            if ((err.status === 403 || err.status === 404) && clerkSignOut) {
              try {
                await clerkSignOut();
              } catch {
                // Ignore sign-out cleanup errors
              }
            }
          }
        } finally {
          if (!cancelled) setSyncing(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    }
  }, [isLoaded, isSignedIn, user, getToken, clerkSignOut]);

  const signInWithProvider = async (strategy, redirectUrl = '/account') => {
    const targetRedirect = redirectUrl || '/account';
    if (isSignedIn && user && localStorage.getItem('shlloka_member_token')) {
      navigate(targetRedirect, { replace: true });
      return;
    }
    if (!signIn) {
      throw new Error('Authentication client is still loading. Please try again.');
    }
    try {
      const result = await signIn.sso({
        strategy,
        redirectCallbackUrl: '/sso-callback',
        redirectUrl: targetRedirect,
      });
      if (result?.error) {
        const msg = result.error.longMessage || result.error.message || 'OAuth sign-in failed.';
        if (/already signed in/i.test(msg) && localStorage.getItem('shlloka_member_token')) {
          navigate(targetRedirect, { replace: true });
          return;
        }
        throw new Error(msg);
      }
    } catch (err) {
      if (/already signed in/i.test(err?.message || '') && localStorage.getItem('shlloka_member_token')) {
        navigate(targetRedirect, { replace: true });
        return;
      }
      console.error(`OAuth (${strategy}) Sign-In Error:`, err);
      throw err;
    }
  };

  const signInWithGoogle = (redirectUrl = '/account') =>
    signInWithProvider('oauth_google', redirectUrl);
  const signInWithFacebook = (redirectUrl = '/account') =>
    signInWithProvider('oauth_facebook', redirectUrl);
  const signInWithLinkedIn = (redirectUrl = '/account') =>
    signInWithProvider('oauth_linkedin_oidc', redirectUrl);

  const handleLogout = async () => {
    localStorage.removeItem('shlloka_member_token');
    localStorage.removeItem('shlloka_member_user');
    setSyncedMember(null);
    if (clerkSignOut) {
      await clerkSignOut();
    }
    navigate('/login');
  };

  const contextValue = {
    isClerkEnabled: true,
    isLoaded,
    isSignedIn: !!isSignedIn,
    user: syncedMember || (user ? {
      id: user.id,
      email: user.primaryEmailAddress?.emailAddress,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.imageUrl,
    } : null),
    clerkUser: user,
    syncing,
    syncError,
    clearSyncError: () => setSyncError(''),
    getFreshToken: () => getToken({ skipCache: true }),
    signInWithProvider,
    signInWithGoogle,
    signInWithFacebook,
    signInWithLinkedIn,
    logout: handleLogout,
  };

  return (
    <ClerkAuthContext.Provider value={contextValue}>
      {children}
    </ClerkAuthContext.Provider>
  );
}

// Fallback Provider when Clerk key is not yet set or during offline/mock dev testing
function FallbackAuthProvider({ children }) {
  const navigate = useNavigate();
  const [member, setMember] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('shlloka_member_user') || 'null');
    } catch {
      return null;
    }
  });

  const signInWithProvider = async (strategy) => {
    const providerLabel =
      strategy === 'oauth_google'
        ? 'Google'
        : strategy === 'oauth_facebook'
        ? 'Facebook'
        : 'LinkedIn';
    throw new Error(
      `${providerLabel} OAuth is not yet configured in this environment. Set a valid VITE_CLERK_PUBLISHABLE_KEY and enable ${providerLabel} in the Clerk Dashboard.`
    );
  };

  const signInWithGoogle = () => signInWithProvider('oauth_google');
  const signInWithFacebook = () => signInWithProvider('oauth_facebook');
  const signInWithLinkedIn = () => signInWithProvider('oauth_linkedin_oidc');

  const logout = () => {
    localStorage.removeItem('shlloka_member_token');
    localStorage.removeItem('shlloka_member_user');
    setMember(null);
    navigate('/login');
  };

  return (
    <ClerkAuthContext.Provider
      value={{
        isClerkEnabled: false,
        isLoaded: true,
        isSignedIn: !!member,
        user: member,
        clerkUser: null,
        syncing: false,
        syncError: '',
        clearSyncError: () => {},
        getFreshToken: async () => null,
        signInWithProvider,
        signInWithGoogle,
        signInWithFacebook,
        signInWithLinkedIn,
        logout,
      }}
    >
      {children}
    </ClerkAuthContext.Provider>
  );
}

export function ClerkAuthProvider({ children }) {
  const navigate = useNavigate();

  if (isClerkKeyValid) {
    return (
      <ClerkProvider
        publishableKey={rawPublishableKey}
        routerPush={(to) => navigate(to)}
        routerReplace={(to) => navigate(to, { replace: true })}
      >
        <ClerkSyncInner>{children}</ClerkSyncInner>
      </ClerkProvider>
    );
  }

  return <FallbackAuthProvider>{children}</FallbackAuthProvider>;
}

export function useClerkAuth() {
  const context = useContext(ClerkAuthContext);
  if (!context) {
    throw new Error('useClerkAuth must be used within a ClerkAuthProvider');
  }
  return context;
}
