// src/components/Login.tsx
import React, { useEffect, useState } from 'react';
import { hasPassword, setPassword, verifyPassword, startSession } from '../utils/auth';

type Props = {
  doctors: string[];
  onLogged: (name: string) => void;
};

export function Login({ doctors, onLogged }: Props) {
  const [name, setName] = useState<string>(doctors[0] || '');
  const [mode, setMode] = useState<'create' | 'login'>('login');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<string>('');

  useEffect(() => {
    (async () => {
      if (!name) return;
      setMsg('');
      const exists = await hasPassword(name);
      setMode(exists ? 'login' : 'create');
      setPw(''); setPw2('');
    })();
  }, [name]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      if (mode === 'create') {
        if (!pw || pw.length < 4) { setMsg('Mot de passe trop court (≥4).'); return; }
        if (pw !== pw2) { setMsg('Les mots de passe ne correspondent pas.'); return; }
        await setPassword(name, pw);
      } else {
        const ok = await verifyPassword(name, pw);
        if (!ok) { setMsg('Mot de passe incorrect.'); return; }
      }
      startSession(name);
      onLogged(name);
    } catch {
      setMsg('Erreur locale. Réessayez.');
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-xl bg-white border rounded-2xl shadow-sm p-6">
        {/* Logo + titre */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded bg-slate-900" />
          <div className="font-bold text-lg">HUMANI — Gestion des gardes MR</div>
        </div>

        {/* Message d’accueil */}
        <p className="text-sm text-slate-700 mb-4">
          Bonjour, vous êtes sur la page d’accueil de l’organisateur de garde des services d’urgences HUMANI.
          Sélectionnez votre nom, puis choisissez ou saisissez votre mot de passe pour accéder à votre page de désidérata.
        </p>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="text-xs text-slate-500">Votre nom</label>
            <select className="w-full border rounded-lg px-3 py-2 mt-1"
              value={name} onChange={e => setName(e.target.value)}>
              {doctors.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          {mode === 'create' ? (
            <>
              <div>
                <label className="text-xs text-slate-500">Créer un mot de passe</label>
                <input type="password" className="w-full border rounded-lg px-3 py-2 mt-1"
                  value={pw} onChange={e => setPw(e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Confirmer le mot de passe</label>
                <input type="password" className="w-full border rounded-lg px-3 py-2 mt-1"
                  value={pw2} onChange={e => setPw2(e.target.value)} />
              </div>
              <button className="w-full px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">
                Créer mon accès
              </button>
            </>
          ) : (
            <>
              <div>
                <label className="text-xs text-slate-500">Mot de passe</label>
                <input type="password" className="w-full border rounded-lg px-3 py-2 mt-1"
                  value={pw} onChange={e => setPw(e.target.value)} />
              </div>
              <button className="w-full px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800">
                Se connecter
              </button>
            </>
          )}

          {msg && <div className="text-sm text-rose-600">{msg}</div>}

          <div className="text-[11px] text-slate-500 pt-2">
            * Démo locale : vos identifiants sont stockés dans votre navigateur (aucun envoi serveur).
          </div>
        </form>
      </div>
    </div>
  );
}
