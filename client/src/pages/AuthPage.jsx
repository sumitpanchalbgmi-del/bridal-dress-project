import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Lock, Mail, User, Phone, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, BACKEND_URL } from '../services/api';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', referral_code_used: '' });
  const [googleStatus, setGoogleStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register, refreshProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/account';

  useEffect(() => {
    apiRequest('/auth/google/status').then(setGoogleStatus).catch(() => {});
    const oauthToken = searchParams.get('token');
    const oauthError = searchParams.get('error');
    if (oauthToken) {
      localStorage.setItem('nz_token', oauthToken);
      refreshProfile().then(() => {
        addToast('Signed in with Google!', 'success');
        navigate(redirectTo);
      });
    } else if (oauthError) {
      addToast('Google sign-in could not be completed. Please try again or use email login.', 'error');
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = mode === 'login'
        ? await login(form.email, form.password)
        : await register(form);
      addToast(`Welcome back, ${user.name}!`, 'success');
      navigate(user.role === 'admin' ? '/admin' : redirectTo);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (email, password) => {
    setMode('login');
    setForm((prev) => ({ ...prev, email, password }));
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-14">
      <div className="rounded-3xl bg-[#FFFDF9] border border-[#C69C5E]/60 p-8 sm:p-10 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">
            <Sparkles className="w-4 h-4 text-[#6B1D2F]" /> Noor &amp; Zari Member Atelier
          </span>
          <h1 className="font-display text-4xl font-semibold">
            {mode === 'login' ? 'Sign In to Your Wardrobe' : 'Create Your Bridal Account'}
          </h1>
        </div>

        <div className="flex rounded-full bg-[#F2ECE4] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-full transition-colors ${mode === 'login' ? 'bg-[#6B1D2F] text-white' : 'text-[#6C5D60]'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-full transition-colors ${mode === 'register' ? 'bg-[#6B1D2F] text-white' : 'text-[#6C5D60]'}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          {mode === 'register' && (
            <>
              <div className="relative">
                <User className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  placeholder="Full Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  placeholder="Mobile Number (+91)"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 outline-none focus:border-[#6B1D2F]"
                />
              </div>
            </>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              required
              type="email"
              placeholder="Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 outline-none focus:border-[#6B1D2F]"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              required
              type="password"
              placeholder="Password (min 6 characters)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 outline-none focus:border-[#6B1D2F]"
            />
          </div>

          {mode === 'register' && (
            <input
              placeholder="Referral Code (Optional — earn +250 bonus points)"
              value={form.referral_code_used}
              onChange={(e) => setForm({ ...form, referral_code_used: e.target.value })}
              className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-4 py-2.5 text-xs outline-none"
            />
          )}

          <button type="submit" disabled={submitting} className="btn-burgundy w-full py-3 rounded-full text-xs font-semibold">
            {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Google Sign-In Integration Status */}
        <div className="pt-3 border-t border-[#EFE7DC] space-y-2">
          <button
            type="button"
            onClick={() => {
              if (googleStatus?.configured && googleStatus?.authUrl) {
                window.location.href = `${BACKEND_URL}${googleStatus.authUrl}`;
              } else {
                addToast(googleStatus?.message || 'Google OAuth requires client credentials.', 'info');
              }
            }}
            className="w-full py-2.5 rounded-full border border-[#E5DBD0] bg-[#FAF8F4] hover:bg-[#F2ECE4] text-xs font-semibold flex items-center justify-center gap-2"
          >
            <span>Continue with Google</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E9C6CA]/50 text-[#6B1D2F]">
              {googleStatus?.configured ? 'Live' : 'API Key Required'}
            </span>
          </button>
          {!googleStatus?.configured && (
            <p className="text-[11px] text-[#6C5D60] flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>Google Sign-In is an external OAuth integration ready for <code>GOOGLE_CLIENT_ID</code>. Use email login or create an account above.</span>
            </p>
          )}
        </div>

        {/* Demo Accounts */}
        <div className="rounded-2xl bg-[#F2ECE4] p-4 space-y-2 text-xs">
          <p className="font-semibold text-[#23191B]">Quick-Fill Evaluation Accounts:</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => quickFill('meera@example.com', 'Bride@2026')}
              className="px-3 py-1.5 rounded-full bg-[#FFFDF9] border border-[#C69C5E] font-semibold hover:bg-[#E9C6CA]/40"
            >
              Customer: meera@example.com
            </button>
            <button
              type="button"
              onClick={() => quickFill('admin@noorandzari.in', 'Admin@Noor2026')}
              className="px-3 py-1.5 rounded-full bg-[#23191B] text-white font-semibold hover:bg-[#6B1D2F]"
            >
              Admin: admin@noorandzari.in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
