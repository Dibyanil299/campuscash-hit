import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun, Upload, User } from 'lucide-react';
import { ACADEMIC_YEARS, BRAND, HIT_DEPARTMENTS, HOSTEL_OPTIONS } from '../../lib/constants';
import { rupeesToPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { UserRole } from '../../types/domain';
import { allowedInstitutionDomains, requireHitEmailVerification } from '../../services/supabaseClient';
import { BrandMark } from '../ui/Primitives';

type AuthMode = 'login' | 'register' | 'reset';

export function AuthScreen() {
  const { setUserAndLoad, notify, theme, setTheme } = useApp();
  const [mode, setMode] = useState<AuthMode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Login / Reset state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Registration state (HIT Haldia exclusive)
  const [fullName, setFullName] = useState('');
  const [studentRoll, setStudentRoll] = useState('');
  const [department, setDepartment] = useState<string>(HIT_DEPARTMENTS[0]);
  const [academicYear, setAcademicYear] = useState<string>(ACADEMIC_YEARS[1]);
  const [semester, setSemester] = useState<number>(3);
  const [hostelInfo, setHostelInfo] = useState<string>(HOSTEL_OPTIONS[0]);
  const [customHostel, setCustomHostel] = useState('');
  const [pocketMoney, setPocketMoney] = useState('5000');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [accountRole, setAccountRole] = useState<UserRole>('student');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError('Profile photo must be under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setBusy(true);
    try {
      const profile = await backend.login(email, password);
      await setUserAndLoad(profile);
      notify(`Welcome back, ${profile.full_name.split(' ')[0]}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (requireHitEmailVerification) {
      const domain = trimmedEmail.split('@')[1] ?? '';
      if (!allowedInstitutionDomains.includes(domain)) {
        setError(`Institutional email verification requires a configured domain (${allowedInstitutionDomains.join(', ')}).`);
        return;
      }
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    const pocketPaise = rupeesToPaise(pocketMoney || '0');

    setBusy(true);
    try {
      const finalHostel = hostelInfo === 'Day Scholar (No Hostel)' ? '' : customHostel.trim() || hostelInfo;
      const { profile, verificationPending } = await backend.register({
        full_name: fullName,
        email: trimmedEmail,
        password,
        student_id_roll: studentRoll,
        department,
        academic_year: academicYear,
        current_semester: semester,
        hostel_info: finalHostel,
        avatar_url: avatarUrl,
        monthly_pocket_money_paise: pocketPaise,
        role: accountRole,
      });

      if (verificationPending) {
        setInfoMessage('Account created. Check your HIT inbox to complete email verification before signing in.');
        setMode('login');
      } else {
        await setUserAndLoad(profile);
        notify('Welcome to CAMPUSCASH | HIT HALDIA!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setBusy(true);
    try {
      await backend.requestPasswordReset(email);
      setInfoMessage('Password reset instructions sent if an account exists for that email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-hairline bg-surface/60 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandMark />
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
            className="p-2 rounded-xl bg-card border border-hairline text-muted hover:text-ink transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Editorial Fintech Pitch */}
        <section className="lg:col-span-5 space-y-6 lg:sticky lg:top-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-hairline text-xs text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            <span>Exclusively for Haldia Institute of Technology</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-[1.12]">
              Every mess thali, evening snack, and roommate split—accounted to the rupee.
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              {BRAND.tagline} Built around daily student life at HIT Haldia with exact ₹ rupee accounting, immutable meal
              price snapshots, and private roommate expense splitting.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {[
              {
                title: 'Hostel Mess & Evening Snacks',
                desc: 'Separate tracking for Veg, Normal Fish, Special Fish, Chicken ₹70 & ₹90, Biryani, Fried Rice, plus 10-second snack logs.',
              },
              {
                title: 'Roommate Split Intelligence',
                desc: 'Equal or custom splits with automated settlement suggestions and group-only access.',
              },
              {
                title: 'Zero-Float ₹ Precision',
                desc: 'Every rupee is stored in exact minor units with rule-based insights from your real ledger.',
              },
            ].map((item) => (
              <div key={item.title} className="cc-card p-4 flex items-start gap-3">
                <CheckCircle2 className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-xs font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-[11px] text-muted border-t border-hairline pt-4 space-y-1">
            <p>
              Mode:{' '}
              <span className="font-medium text-ink">
                {backend.mode === 'supabase' ? 'Connected to Supabase PostgreSQL' : 'Local Persistent Sandbox (Browser DB)'}
              </span>
            </p>
            <p>{BRAND.disclaimer}</p>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-7">
          <div className="cc-card p-6 sm:p-8 shadow-soft">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-surface border border-hairline mb-6">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'HIT Student Sign Up' },
                  { id: 'reset', label: 'Reset Password' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setError('');
                    setInfoMessage('');
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    mode === tab.id ? 'bg-card text-ink shadow-card border border-hairline' : 'text-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {error}
              </div>
            )}
            {infoMessage && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-accent/10 border border-accent/30 text-xs text-accent">
                {infoMessage}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-muted absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@hithaldia.ac.in"
                      className="cc-input pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-muted absolute left-3 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="cc-input pl-9 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-2.5 text-muted hover:text-ink"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={busy} className="cc-btn-primary w-full flex items-center justify-center gap-2">
                  <span>{busy ? 'Signing in...' : 'Sign In to CAMPUSCASH'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="flex items-center gap-4 pb-2 border-b border-hairline">
                  <div className="h-14 w-14 rounded-2xl bg-surface border border-hairline overflow-hidden flex items-center justify-center shrink-0">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="Student avatar" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-6 w-6 text-muted" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-ink">HIT Haldia Student Onboarding</p>
                    <p className="text-[11px] text-muted">
                      Your student ID and financial ledger remain strictly private.
                    </p>
                    <label className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-medium text-accent cursor-pointer hover:underline">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload profile photo (optional)</span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Arnab Chatterjee"
                      className="cc-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">HIT Student ID / Roll No. *</label>
                    <input
                      type="text"
                      required
                      value={studentRoll}
                      onChange={(e) => setStudentRoll(e.target.value)}
                      placeholder="e.g. 23/CSE/042"
                      className="cc-input uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@hithaldia.ac.in"
                      className="cc-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Password *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="cc-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-medium text-muted mb-1">Department *</label>
                    <select value={department} onChange={(e) => setDepartment(e.target.value)} className="cc-input">
                      {HIT_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Academic Year *</label>
                    <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="cc-input">
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Current Semester *</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(Number(e.target.value))}
                      className="cc-input"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Hostel Information (Optional)</label>
                    <select value={hostelInfo} onChange={(e) => setHostelInfo(e.target.value)} className="cc-input">
                      {HOSTEL_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Monthly Pocket Money (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={pocketMoney}
                      onChange={(e) => setPocketMoney(e.target.value)}
                      placeholder="e.g. 5000"
                      className="cc-input tabular-nums"
                    />
                  </div>
                </div>

                {hostelInfo !== 'Day Scholar (No Hostel)' && (
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">
                      Hostel / Room Details (Optional)
                    </label>
                    <input
                      type="text"
                      value={customHostel}
                      onChange={(e) => setCustomHostel(e.target.value)}
                      placeholder="e.g. Block B · Room 204"
                      className="cc-input"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Account Role</label>
                  <select
                    aria-label="Account Role"
                    value={accountRole}
                    onChange={(e) => setAccountRole(e.target.value as UserRole)}
                    className="cc-input"
                  >
                    <option value="student">HIT Hostel Student</option>
                    <option value="admin">HIT Mess Administrator</option>
                  </select>
                </div>

                <button type="submit" disabled={busy} className="cc-btn-primary w-full flex items-center justify-center gap-2">
                  <span>{busy ? 'Creating HIT Student Account...' : 'Create CAMPUSCASH Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <p className="text-xs text-muted leading-relaxed">
                  Enter the email address linked to your CAMPUSCASH | HIT HALDIA account to receive password recovery
                  instructions.
                </p>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">Registered Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@hithaldia.ac.in"
                    className="cc-input"
                  />
                </div>
                <button type="submit" disabled={busy} className="cc-btn-primary w-full">
                  {busy ? 'Sending Reset Link...' : 'Send Password Reset Instructions'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
