import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, User, ScanFace, ShieldCheck, Activity, Fingerprint } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

export default function Login() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifiant, setIdentifiant] = useState('');
  const [motdepasse, setMotdepasse] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (admin) return <Navigate to="/dashboard" replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(identifiant, motdepasse);
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Identifiants incorrects'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-900 lg:block">
        <img src="/camera-tracking.gif" alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2">
              <ScanFace className="h-7 w-7" />
            </div>
            <span className="text-xl font-semibold">FaceTrack</span>
          </div>
          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight">Pointage par reconnaissance faciale et sécurité sur site en temps réel.</h1>
            <ul className="space-y-3 text-slate-300">
              <li className="flex items-center gap-3"><Activity className="h-5 w-5 text-blue-400" /> Détection et suivi des visages en direct</li>
              <li className="flex items-center gap-3"><Fingerprint className="h-5 w-5 text-blue-400" /> Vérification gestuelle anti-fraude (liveness)</li>
              <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-blue-400" /> Alertes de sécurité instantanées</li>
            </ul>
          </div>
          <p className="text-sm text-slate-500">MongoDB · Express · React · Node.js · face-api.js</p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-slate-50 p-6">
        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Connexion</h2>
            <p className="mt-1 text-sm text-slate-500">Espace administrateur / sécurité</p>
          </div>
          <label className="block">
            <span className="label">Identifiant</span>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input !pl-9" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} autoComplete="username" required />
            </div>
          </label>
          <label className="block">
            <span className="label">Mot de passe</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="password" className="input !pl-9" value={motdepasse} onChange={(e) => setMotdepasse(e.target.value)} autoComplete="current-password" required />
            </div>
          </label>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </motion.form>
      </div>
    </div>
  );
}
