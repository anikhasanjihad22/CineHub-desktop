import {useState, type FormEvent} from 'react';
import {supabase} from '../lib/supabase';
import {signInWithProvider, signInWithTelegram, TELEGRAM_LOGIN_URL, type SocialProvider} from '../lib/social';
import {SocialIcon} from '../components/Icons';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const [socialBusy, setSocialBusy] = useState<string | null>(null);

  const social = async (k: SocialProvider | 'telegram') => {
    if (socialBusy) return;
    setError(''); setNote(''); setSocialBusy(k);
    try {
      if (k === 'telegram') await signInWithTelegram(); else await signInWithProvider(k);
    } catch (err) { setError(err instanceof Error ? err.message : 'Sign-in failed'); }
    finally { setSocialBusy(null); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setNote(''); setBusy(true);
    try {
      if (mode === 'in') {
        const {error} = await supabase.auth.signInWithPassword({email: email.trim(), password});
        if (error) throw error;
      } else if (mode === 'up') {
        const {data, error} = await supabase.auth.signUp({email: email.trim(), password});
        if (error) throw error;
        if (!data.session) setNote('Check your email to confirm your account, then sign in.');
      } else {
        const {error} = await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) throw error;
        setNote('If that email has an account, a reset link is on its way.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-bg" aria-hidden />
      <form className="card" onSubmit={submit} key={mode}>
        <div className="wordmark">CINE<b>HUB</b></div>
        <h1>{mode === 'in' ? 'Welcome back' : mode === 'up' ? 'Create account' : 'Reset password'}</h1>
        <div className="sub">{mode === 'forgot' ? 'We will email you a reset link' : 'Unlimited movies, shows & more'}</div>
        <label className="float">
          <input className="field" type="email" placeholder=" " value={email} onChange={e => setEmail(e.target.value)} autoFocus required />
          <span>Email</span>
        </label>
        {mode !== 'forgot' && (
          <label className="float">
            <input className="field" type="password" placeholder=" " value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
            <span>Password</span>
          </label>
        )}
        {error && <div className="err">{error}</div>}
        {note && <div className="ok">{note}</div>}
        <button className="btn accent press" disabled={busy}>
          {busy ? <i className="btn-spin" /> : mode === 'in' ? 'Sign In' : mode === 'up' ? 'Sign Up' : 'Send link'}
        </button>
        {mode !== 'forgot' && (
          <>
            <div className="or"><span>or continue with</span></div>
            <div className="social">
              {(['google', ...(TELEGRAM_LOGIN_URL ? ['telegram'] : [])] as Array<SocialProvider | 'telegram'>).map(k => (
                <button key={k} type="button" disabled={!!socialBusy} className={`sbtn ${k} press${socialBusy === k ? ' loading' : ''}`} onClick={() => social(k)} title={`Continue with ${k}`}>
                  {socialBusy === k ? <i className="btn-spin dark" /> : <SocialIcon name={k} />}
                </button>
              ))}
            </div>
          </>
        )}
        <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 18, flexWrap: 'wrap', gap: 8}}>
          {mode === 'in' ? (
            <>
              <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password?</button>
              <span className="muted" style={{fontSize: 14}}>New to CineHub? <button type="button" className="link strong" onClick={() => setMode('up')}>Sign up now</button></span>
            </>
          ) : (
            <button type="button" className="link" onClick={() => { setMode('in'); setError(''); setNote(''); }}>Back to sign in</button>
          )}
        </div>
      </form>
    </div>
  );
}
