import React, { useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

export function AuthView() {
  const { login, register, loginDemo, theme, setTheme, platform } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register({ username, email, displayName, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    setError('');
    setSubmitting(true);
    try {
      await loginDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#050505] text-zinc-950 dark:text-zinc-50 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 lg:px-12 py-4 border-b border-zinc-200 dark:border-zinc-800/80">
        <div className="flex items-center gap-2.5 shrink-0">
          {platform.logoUrl ? (
            <img
              src={platform.logoUrl}
              alt={platform.platformName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-md object-cover"
            />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-display font-bold text-sm flex items-center justify-center">
              {(platform.logoText || 'B').slice(0, 1)}
            </span>
          )}
          <span className="font-display text-2xl font-bold tracking-tight whitespace-nowrap shrink-0">
            {platform.logoText || platform.platformName || 'BLOOP'}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label="Toggle color theme"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-stretch max-w-7xl w-full mx-auto">
        {/* Left Visual Showcase */}
        <section className="lg:col-span-7 p-6 sm:p-10 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800/80">
          <div className="space-y-4 max-w-xl">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Visual Social Platform · Color, Culture & Memes
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance">
              Share vivid frames, reels, and culture in real time.
            </h1>
            <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg">
              A vibrant, fast social space built for photographers, meme creators, filmmakers, and everyday visual stories.
            </p>
          </div>

          <div className="grid grid-cols-12 gap-4 mt-8 lg:mt-10 items-stretch">
            <div className="col-span-7 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 aspect-[4/3]">
              <img
                src="/src/assets/images/color_neon_street_tokyo_1796512528193.jpg"
                alt="Colorful neon rain reflections on a Tokyo night street"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="col-span-5 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 aspect-[3/4]">
              <img
                src="/src/assets/images/color_portrait_sunlight_1796512529413.jpg"
                alt="Golden-hour editorial portrait with warm sunlight shadows"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-8 mt-8 border-t border-zinc-200 dark:border-zinc-800/80">
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">60+ creators</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Active photography & meme accounts</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">5 tones</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Original, Vivid, Warm, Noir & Silver</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">Private</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Granular account & safety controls</div>
            </div>
          </div>
        </section>

        {/* Right Auth Form */}
        <section className="lg:col-span-5 p-6 sm:p-10 lg:p-14 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md mx-auto space-y-6"
          >
            {/* Segmented Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2.5 px-4 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2.5 px-4 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                {mode === 'login' ? 'Welcome back' : `Join ${platform.platformName || 'BLOOP'}`}
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {mode === 'login'
                  ? 'Sign in with your username or email address.'
                  : platform.allowRegistration
                    ? 'Create your creator profile in seconds.'
                    : 'New registrations are currently paused by an administrator.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-sm"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'login' ? (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or handle"
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
                        placeholder="alex.mono"
                        className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@studio.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || (mode === 'register' && !platform.allowRegistration)}
                className="w-full h-11 px-5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-indigo-700 dark:hover:bg-indigo-600 disabled:opacity-50 transition-colors"
              >
                <span>
                  {submitting
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Sign In'
                      : platform.allowRegistration
                        ? 'Create Account'
                        : 'Registration Paused'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white dark:bg-[#050505] px-3 text-zinc-500 dark:text-zinc-400">
                  Instant Preview
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleDemo}
              className="w-full h-11 px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-sm font-medium flex items-center justify-center gap-3 transition-colors"
            >
              <img
                src="/src/assets/images/avatar_mara_1796510768151.jpg"
                alt="Mara Lindqvist"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover"
              />
              <span>Continue as Demo Creator (@mara.k)</span>
            </button>
          </motion.div>
        </section>
      </main>
    </div>
  );
}
