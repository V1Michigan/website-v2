import { useEffect, useState } from 'react';
import supabase from '@/utils/supabaseClient';

const returnKey = 'shipmas:google-return';

// Supabase uses the URL fragment for the session, so keep the tab and
// selected train car separately until the shared auth provider is ready.
export function readReturn() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(returnKey));
    if (saved?.expires > Date.now() && ['#/', '#/tree', '#/rules'].includes(saved.route)) return saved;
  } catch {
    // An ordinary visit does not need site storage.
  }
  return null;
}

export function useGoogleSignIn({ route, returning, user, loading }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading || !returning || !readReturn()) return;
    sessionStorage.removeItem(returnKey);
    // Only restore the fragment after Supabase has processed the callback.
    window.history.replaceState(window.history.state, '', '/shipmas' + route);
    if (!user) setError('Google sign-in wasn’t completed. Please try again.');
  }, [loading, returning, user, route]);

  useEffect(() => {
    // Back from the Google account chooser can restore a frozen page.
    const reset = () => setPending(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  async function signIn(run) {
    if (pending || loading) return;
    setPending(true);
    setError('');
    try {
      sessionStorage.setItem(returnKey, JSON.stringify({ route, run, expires: Date.now() + 15 * 60_000 }));
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: new URL('/shipmas', window.location.origin).href },
      });
      if (error) throw error;
    } catch {
      if (readReturn()) sessionStorage.removeItem(returnKey);
      setPending(false);
      setError('Couldn’t start Google sign-in. Check your connection and allow site storage, then try again.');
    }
  }

  return { signIn, pending, error, dismiss: () => setError('') };
}
