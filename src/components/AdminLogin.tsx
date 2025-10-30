import React, { useState } from 'react';
import { ADMIN_PASS, startAdminSession } from '../utils/auth';

export function AdminLogin({ onSuccess, onCancel }:{ onSuccess:()=>void; onCancel:()=>void }) {
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState<string|null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pwd === ADMIN_PASS) {
      startAdminSession();
      onSuccess();
    } else {
      setErr('Mot de passe admin incorrect');
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-slate-100">
      <form onSubmit={submit} className="w-full max-w-sm p-6 rounded-2xl border bg-white shadow-sm space-y-3">
        <div className="text-lg font-semibold">Accès administrateur</div>
        <input
          type="password"
          placeholder="Mot de passe admin"
          className="w-full border rounded-lg px-3 py-2"
          value={pwd}
          onChange={e=>setPwd(e.target.value)}
        />
        {err && <div className="text-sm text-rose-600">{err}</div>}
        <div className="flex gap-2">
          <button type="submit" className="px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800">Se connecter</button>
          <button type="button" onClick={onCancel} className="px-3 py-2 rounded-lg border hover:bg-slate-50">Annuler</button>
        </div>
      </form>
    </div>
  );
}
