const SOCIAL_REG_PREF_KEY = 'shlloka_social_reg_pref';

/**
 * UI-only helper to remember whether this browser has completed a social-provider
 * registration/sign-in so returning social members see social buttons automatically
 * after logout, while first-time visitors see email/password login + Become a Member.
 *
 * SECURITY NOTE: Never used for authentication or authorization. All sessions
 * are verified by Clerk and backend JWTs.
 */
export function getSocialRegistrationPref() {
  try {
    const raw = localStorage.getItem(SOCIAL_REG_PREF_KEY);
    if (!raw) return { socialRegistered: false, provider: null };
    const parsed = JSON.parse(raw);
    return {
      socialRegistered: Boolean(parsed?.socialRegistered),
      provider: parsed?.provider || null,
    };
  } catch {
    return { socialRegistered: false, provider: null };
  }
}

export function recordSocialRegistrationPref(provider = 'google') {
  try {
    localStorage.setItem(
      SOCIAL_REG_PREF_KEY,
      JSON.stringify({
        socialRegistered: true,
        provider: provider || 'google',
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSocialRegistrationPref() {
  try {
    localStorage.removeItem(SOCIAL_REG_PREF_KEY);
  } catch {
    // Ignore storage errors
  }
}
