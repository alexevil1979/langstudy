'use client';

import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';

export function PinGate({ children }: { children: React.ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth')
      .then((r) => r.json())
      .then((data) => {
        setLocked(Boolean(data.requirePin && !data.authenticated));
      })
      .catch(() => setLocked(false))
      .finally(() => setChecking(false));
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (res.ok && data.authenticated) {
      setLocked(false);
    } else {
      setError(data.error || 'Неверный ПИН-код');
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-slate-500 text-sm">Загрузка FAMILY LANGUAGE ACADEMY...</div>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-slate-950 dark:to-slate-900">
        <form onSubmit={handleUnlock} className="glass-card max-w-sm w-full p-6 space-y-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-brand-600/10 text-brand-600 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">FAMILY LANGUAGE ACADEMY</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Введите семейный ПИН-код для входа
            </p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            className="w-full text-center text-2xl tracking-widest px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-brand-500"
            autoFocus
          />
          {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold transition"
          >
            Войти
          </button>
        </form>
      </div>
    );
  }

  return <>{children}</>;
}
