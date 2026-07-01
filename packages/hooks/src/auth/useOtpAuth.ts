'use client';

import { useState } from 'react';

export type VerifyResult = { isTenantAdmin: boolean; isGroupAdmin: boolean };

export function useOtpAuth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);

  async function sendOtp(email: string): Promise<boolean> {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Failed to send OTP. Try again.');
        return false;
      }
      const data = await res.json();
      setNonce(data.nonce);
      return true;
    } catch {
      setError('Network error. Check your connection.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(email: string, otp: string): Promise<VerifyResult | null> {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, nonce }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Invalid OTP. Please try again.');
        return null;
      }
      const data = await res.json();
      return {
        isTenantAdmin: data.is_tenant_admin ?? false,
        isGroupAdmin:  data.is_group_admin  ?? false,
      };
    } catch {
      setError('Network error. Check your connection.');
      return null;
    } finally {
      setLoading(false);
    }
  }

  return { sendOtp, verifyOtp, loading, error, setError };
}
