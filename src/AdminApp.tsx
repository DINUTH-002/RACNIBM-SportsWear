import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { DEFAULT_CONFIG, UnitSystem } from './utils/sizing';

const SESSION_KEY = 'rac-admin-session';

interface StoredSession {
  token: string;
  email: string;
  expiresAt: number;
}

function loadSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.token || parsed.expiresAt < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function AdminApp() {
  const [session, setSession] = useState<StoredSession | null>(() => loadSession());
  const [unit] = useState<UnitSystem>(DEFAULT_CONFIG.unit);

  useEffect(() => {
    document.title = 'Admin — Rotaract NIBM Jersey Orders';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  return (
    <div
      className="relative min-h-screen flex flex-col text-slate-100 [overflow-x:clip]"
      style={{
        background: 'linear-gradient(160deg, #030917 0%, #051128 50%, #091833 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 blueprint-dot-grid opacity-55"
      />
      <div className="relative w-full max-w-[1420px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex-1 flex flex-col gap-6">
        <AdminDashboard
          unit={unit}
          adminToken={session?.token ?? null}
          adminEmail={session?.email ?? null}
          onAuthenticated={(token, email) => {
            // Tokens last 12h on the server; keep the session only for this browser tab.
            const next = { token, email, expiresAt: Date.now() + 12 * 60 * 60 * 1000 };
            try {
              sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
            } catch {
              /* storage unavailable — session lasts until refresh */
            }
            setSession(next);
          }}
          onSignedOut={() => {
            try {
              sessionStorage.removeItem(SESSION_KEY);
            } catch {
              /* ignore */
            }
            setSession(null);
          }}
          onBackToShowcase={() => {
            window.location.href = '/';
          }}
          onOrdersMutated={() => {}}
        />
      </div>
    </div>
  );
}
