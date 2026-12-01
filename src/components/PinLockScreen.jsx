import { useState } from 'react';
import { Lock } from 'lucide-react';
import { hashPin } from '../utils/pinLock.js';

export default function PinLockScreen({ expectedHash, onUnlock }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!pin.trim()) return;
    const hashed = await hashPin(pin);
    if (hashed === expectedHash) {
      onUnlock();
    } else {
      setError('PIN salah, coba lagi.');
      setPin('');
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-dark dark:text-off-white flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl space-y-4 dark:border-white/10 dark:bg-slate-900"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-safe/15 text-safe">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold">Spendy Terkunci</h1>
          <p className="text-xs text-slate-500 dark:text-off-white/60">
            Masukkan PIN lokal untuk membuka catatan keuanganmu.
          </p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="••••"
          className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 text-center text-xl font-bold tracking-[0.4em] text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
        />

        {error && <p className="text-xs text-overbudget">{error}</p>}

        <button
          type="submit"
          className="w-full rounded-xl bg-safe py-2.5 text-sm font-semibold text-slate-dark hover:brightness-110"
        >
          Buka Spendy
        </button>
      </form>
    </main>
  );
}

