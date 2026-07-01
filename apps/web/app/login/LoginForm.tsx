'use client';

import { useRef, useState } from 'react';
import { enterApp } from '@/lib/client/auth-session';
import { useOtpAuth } from '@arth/hooks';

type Step = 'email' | 'otp';

const NAVY = '#14234B';
const ORANGE = '#F07222';
const BG = '#F0F2F8';
const MUTED = '#8490A8';
const RED = '#D93025';

function ArthLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" rx="27" fill={NAVY} />
      <g transform="translate(20,20)">
        <rect x="14" y="18" width="52" height="5" rx="2.5" fill="#FFFFFF" />
        <rect x="19" y="24" width="4.4" height="26" fill="#FFFFFF" />
        <rect x="30.8" y="24" width="4.4" height="35" fill="#FFFFFF" />
        <rect x="42.6" y="24" width="4.4" height="26" fill="#FFFFFF" />
        <polygon points="53,24 66,42 53,60" fill={ORANGE} />
      </g>
    </svg>
  );
}

function EnvelopeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 7l10 7 10-7" />
    </svg>
  );
}

function OtpBox({
  index,
  value,
  inputRef,
  onChange,
  onKeyDown,
  onPaste,
}: {
  index: number;
  value: string;
  inputRef: (el: HTMLInputElement | null) => void;
  onChange: (index: number, val: string) => void;
  onKeyDown: (index: number, e: React.KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (index: number, e: React.ClipboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      maxLength={1}
      value={value}
      onChange={(e) => onChange(index, e.target.value.replace(/\D/, ''))}
      onKeyDown={(e) => onKeyDown(index, e)}
      onPaste={(e) => onPaste(index, e)}
      style={{
        width: 44,
        height: 52,
        textAlign: 'center',
        fontSize: 22,
        fontWeight: 700,
        border: `2px solid ${value ? NAVY : '#D1D9E8'}`,
        borderRadius: 10,
        outline: 'none',
        color: NAVY,
        background: value ? '#EEF1FA' : '#FAFBFD',
        transition: 'border-color 0.15s, background 0.15s',
        caretColor: ORANGE,
      }}
      onFocus={(e) => (e.target.style.borderColor = ORANGE)}
      onBlur={(e) => (e.target.style.borderColor = e.target.value ? NAVY : '#D1D9E8')}
    />
  );
}

export default function LoginForm() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState<string[]>(Array(6).fill(''));
  const [btnHover, setBtnHover] = useState(false);

  const { sendOtp, verifyOtp, loading, error, setError } = useOtpAuth();
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Enter a valid work email address.');
      return;
    }
    const ok = await sendOtp(email);
    if (ok) setStep('otp');
  }

  async function handleVerifyOtp(digits: string[]) {
    const code = digits.join('');
    if (code.length < 6) return;
    const result = await verifyOtp(email, code);
    if (result) {
      enterApp();
    } else {
      setOtp(Array(6).fill(''));
      setTimeout(() => otpRefs.current[0]?.focus(), 0);
    }
  }

  function handleOtpChange(index: number, val: string) {
    if (!val) return;
    const next = [...otp];
    next[index] = val;
    setOtp(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    } else {
      handleVerifyOtp(next);
    }
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      if (otp[index]) {
        const next = [...otp];
        next[index] = '';
        setOtp(next);
      } else if (index > 0) {
        otpRefs.current[index - 1]?.focus();
      }
    }
  }

  function handleOtpPaste(index: number, e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6 - index);
    if (!digits) return;
    const next = [...otp];
    for (let i = 0; i < digits.length; i++) next[index + i] = digits[i];
    setOtp(next);
    const focusAt = Math.min(index + digits.length, 5);
    otpRefs.current[focusAt]?.focus();
    if (next.join('').length === 6) handleVerifyOtp(next);
  }

  function goBack() {
    setStep('email');
    setOtp(Array(6).fill(''));
    setError(null);
  }


  return (
    <div style={{ minHeight: '100vh', background: BG, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>

      {/* Card */}
      <div style={{ background: '#FFFFFF', borderRadius: 20, boxShadow: '0 4px 32px rgba(20,35,75,0.10)', width: '100%', maxWidth: 420, padding: '40px 36px 32px', boxSizing: 'border-box' }}>

        {/* Logo row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <ArthLogo />
          <div>
            <div style={{ fontWeight: 800, fontSize: 22, color: NAVY, letterSpacing: '-0.5px', lineHeight: 1 }}>Arth</div>
            <div style={{ fontSize: 10, color: MUTED, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 3 }}>A Stride Product</div>
          </div>
        </div>

        {step === 'email' ? (
          /* ── Email step ── */
          <>
            <div style={{ marginBottom: 24 }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: NAVY, letterSpacing: '-0.4px' }}>Welcome back</h1>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: MUTED }}>Enter your work email to receive a one-time code.</p>
            </div>

            <form onSubmit={handleSendOtp}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: MUTED, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>
                Work Email
              </label>
              <div style={{ display: 'flex', alignItems: 'center', border: `1.5px solid #D1D9E8`, borderRadius: 10, padding: '0 14px', background: '#FAFBFD', gap: 10, transition: 'border-color 0.15s' }}
                onFocusCapture={(e) => (e.currentTarget.style.borderColor = ORANGE)}
                onBlurCapture={(e) => (e.currentTarget.style.borderColor = '#D1D9E8')}
              >
                <EnvelopeIcon />
                <input
                  type="email"
                  placeholder="you@yourfirm.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', padding: '13px 0', fontSize: 15, color: NAVY }}
                />
              </div>

              {error && (
                <div style={{ marginTop: 10, padding: '9px 14px', background: '#FEF0EE', border: `1.5px solid ${RED}`, borderRadius: 8, fontSize: 13, color: RED, fontWeight: 500 }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                onMouseEnter={() => setBtnHover(true)}
                onMouseLeave={() => setBtnHover(false)}
                style={{ marginTop: 16, width: '100%', padding: '13px 0', borderRadius: 10, border: 'none', background: btnHover ? ORANGE : NAVY, color: '#FFFFFF', fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: loading ? 0.7 : 1, transition: 'background 0.2s, opacity 0.2s' }}
              >
                {loading ? 'Sending…' : <>Send OTP <span style={{ fontSize: 18, lineHeight: 1 }}>→</span></>}
              </button>
            </form>
          </>

        ) : (
          /* ── OTP step ── */
          <>
            <div style={{ marginBottom: 24 }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: NAVY, letterSpacing: '-0.4px' }}>Check your inbox</h1>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: MUTED }}>
                We sent a 6-digit code to <strong style={{ color: NAVY }}>{email}</strong>
              </p>
            </div>

            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: MUTED, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>
              One-Time Code
            </label>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
              {otp.map((digit, i) => (
                <OtpBox
                  key={i}
                  index={i}
                  value={digit}
                  inputRef={(el) => { otpRefs.current[i] = el; }}
                  onChange={handleOtpChange}
                  onKeyDown={handleOtpKeyDown}
                  onPaste={handleOtpPaste}
                />
              ))}
            </div>

            {error && (
              <div style={{ marginTop: 12, padding: '9px 14px', background: '#FEF0EE', border: `1.5px solid ${RED}`, borderRadius: 8, fontSize: 13, color: RED, fontWeight: 500 }}>
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading || otp.join('').length < 6}
              onMouseEnter={() => setBtnHover(true)}
              onMouseLeave={() => setBtnHover(false)}
              onClick={() => handleVerifyOtp(otp)}
              style={{ marginTop: 16, width: '100%', padding: '13px 0', borderRadius: 10, border: 'none', background: btnHover ? ORANGE : NAVY, color: '#FFFFFF', fontSize: 15, fontWeight: 700, cursor: (loading || otp.join('').length < 6) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: (loading || otp.join('').length < 6) ? 0.6 : 1, transition: 'background 0.2s, opacity 0.2s' }}
            >
              {loading ? 'Verifying…' : <>Verify &amp; Sign In <span style={{ fontSize: 18, lineHeight: 1 }}>→</span></>}
            </button>

            <button
              type="button"
              onClick={goBack}
              style={{ marginTop: 14, width: '100%', background: 'none', border: 'none', color: MUTED, fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
            >
              ← Use a different email
            </button>
          </>
        )}
      </div>

      {/* Footer */}
      <p style={{ marginTop: 24, fontSize: 12, color: MUTED, textAlign: 'center' }}>
        Sign in with your work email. A one-time code will be sent.
      </p>
    </div>
  );
}
