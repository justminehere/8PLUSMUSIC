import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ArcadeAtmosphere from './ArcadeAtmosphere';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthPageProps {
  initialMode?: AuthMode;
  onBack?: () => void;
}

export default function AuthPage({ initialMode = 'login', onBack }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (resetError) throw resetError;
        setMessage('If that address belongs to an account, a reset link is on its way.');
      } else if (mode === 'reset') {
        if (password.length < 10) throw new Error('Use at least 10 characters for your new password.');
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMessage('Your password has been changed.');
      } else if (mode === 'signup') {
        if (password.length < 10) throw new Error('Use at least 10 characters for your password.');
        const { error: signupError } = await supabase.auth.signUp({ email, password });
        if (signupError) throw signupError;
        setMessage('Your account is ready. Continue to create your 8+ profile.');
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
      }
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message.toLowerCase() : '';
      setError(detail.includes('10 characters') ? 'Use at least 10 characters for your password.' : 'We could not complete that request. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'signup' ? 'CREATE YOUR ACCOUNT' : mode === 'forgot' ? 'RESET YOUR PASSWORD' : mode === 'reset' ? 'CHOOSE A NEW PASSWORD' : 'WELCOME BACK';
  return (
    <div className="min-h-screen bg-black text-white relative flex items-center justify-center px-5 py-12 overflow-hidden">
      <ArcadeAtmosphere />
      <div className="relative z-10 w-full max-w-md fan-pixel-border rounded-2xl p-7 sm:p-9" style={{ background: 'rgba(7,7,7,0.94)', borderColor: 'rgba(45,212,191,0.35)' }}>
        <button onClick={onBack ?? (() => { window.location.href = '/'; })} className="flex items-center gap-2 text-[10px] font-press-start text-zinc-500 hover:text-teal-300 mb-8 transition-colors"><ArrowLeft size={13} /> BACK</button>
        <div className="flex items-center gap-3 mb-2"><LockKeyhole className="text-teal-300" size={22} /><p className="font-press-start text-sm text-white">8<span className="text-pink-400">PLUS</span><span className="text-teal-300">MUSIC</span></p></div>
        <h1 className="font-press-start text-lg text-white leading-relaxed mb-3">{title}</h1>
        <p className="text-sm text-zinc-400 leading-relaxed mb-7">Your account keeps your profile, roles, animal display, and privacy choices together.</p>
        <form onSubmit={submit} className="space-y-4">
          {mode !== 'reset' && <label className="block"><span className="font-press-start text-[9px] text-teal-300 block mb-2">EMAIL</span><div className="relative"><Mail size={16} className="absolute left-3 top-3.5 text-zinc-500" /><input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-lg border border-white/15 bg-white/5 py-3 pl-10 pr-3 text-white outline-none focus:border-teal-300" autoComplete="email" /></div></label>}
          {mode !== 'forgot' && <label className="block"><span className="font-press-start text-[9px] text-teal-300 block mb-2">{mode === 'reset' ? 'NEW PASSWORD' : 'PASSWORD'}</span><div className="relative"><UserPlus size={16} className="absolute left-3 top-3.5 text-zinc-500" /><input required minLength={10} type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-lg border border-white/15 bg-white/5 py-3 pl-10 pr-11 text-white outline-none focus:border-teal-300" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-3 text-zinc-500 hover:text-white" aria-label="Show password">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>}
          {mode === 'signup' && <p className="text-xs text-zinc-500">Use 10 or more characters. Never reuse a password from another site.</p>}
          {error && <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{error}</p>}
          {message && <p className="rounded-lg border border-teal-400/30 bg-teal-400/10 p-3 text-sm text-teal-200">{message}</p>}
          <button disabled={busy} className="w-full rounded-lg border border-pink-400 bg-pink-400/15 py-3 font-press-start text-[10px] text-pink-200 transition hover:bg-pink-400/25 disabled:opacity-50">{busy ? 'PLEASE WAIT' : mode === 'signup' ? 'CREATE ACCOUNT' : mode === 'forgot' ? 'SEND RESET LINK' : mode === 'reset' ? 'SAVE NEW PASSWORD' : 'SIGN IN'}</button>
        </form>
        {mode === 'login' && <div className="mt-6 flex flex-col gap-3 text-center text-xs"><button onClick={() => setMode('forgot')} className="text-teal-300 hover:underline">Forgot password?</button><button onClick={() => setMode('signup')} className="text-pink-300 hover:underline">Need an account? Create one</button></div>}
        {(mode === 'signup' || mode === 'forgot') && <button onClick={() => setMode('login')} className="mt-6 w-full text-center text-xs text-teal-300 hover:underline">Back to sign in</button>}
      </div>
    </div>
  );
}
