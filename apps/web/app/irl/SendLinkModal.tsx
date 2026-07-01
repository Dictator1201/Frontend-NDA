'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { HiOutlineXMark, HiOutlineDocumentDuplicate, HiOutlinePaperAirplane, HiOutlineXCircle, HiOutlineCheckCircle } from 'react-icons/hi2';

interface Props {
  facilityId: string;
  lakeId: string;
  itemCount: number;
  existingToken: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function defaultExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString().slice(0, 10);
}

function minExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function getPortalBase(): string {
  return typeof window !== 'undefined' ? `${window.location.origin}/portal` : '/portal';
}

function EmailChipInput({ label, required, chips, onAdd, onRemove, singleOnly, placeholder }: {
  label: string;
  required?: boolean;
  chips: string[];
  onAdd: (e: string) => void;
  onRemove: (e: string) => void;
  singleOnly?: boolean;
  placeholder?: string;
}) {
  const [input, setInput] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const commit = () => {
    const val = input.trim();
    if (!val) return;
    if (!isValidEmail(val)) { setErr('Invalid email'); return; }
    if (chips.includes(val)) { setErr('Already added'); return; }
    if (singleOnly && chips.length >= 1) { setErr('Only one recipient allowed'); return; }
    onAdd(val);
    setInput('');
    setErr(null);
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); }
    if (e.key === 'Backspace' && !input && chips.length) onRemove(chips[chips.length - 1]);
  };

  return (
    <div style={{ marginBottom: '16px' }}>
      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
        {label} {required && <span style={{ color: '#C0392B' }}>*</span>}
      </label>
      <div style={{
        minHeight: '44px', display: 'flex', flexWrap: 'wrap', gap: '6px',
        alignItems: 'center', padding: '8px 12px',
        border: '1.5px solid #4F46E5', borderRadius: '8px', background: '#fff',
        cursor: 'text',
      }}>
        {chips.map((c) => (
          <span key={c} style={{
            display: 'inline-flex', alignItems: 'center', gap: '4px',
            padding: '3px 8px', borderRadius: '6px',
            background: '#EEF2FF', color: '#4F46E5',
            fontSize: '12px', fontWeight: 600,
          }}>
            {c}
            <button type="button" onClick={() => onRemove(c)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', display: 'flex', padding: 0 }}
              onMouseEnter={e => (e.currentTarget.style.color = '#C0392B')}
              onMouseLeave={e => (e.currentTarget.style.color = '#4F46E5')}
            >
              <HiOutlineXCircle style={{ width: '14px', height: '14px' }} />
            </button>
          </span>
        ))}
        {(!singleOnly || chips.length === 0) && (
          <input
            type="email"
            value={input}
            onChange={(e) => { setInput(e.target.value); setErr(null); }}
            onKeyDown={handleKey}
            onBlur={commit}
            placeholder={chips.length === 0 ? (placeholder ?? 'email@company.com') : ''}
            style={{
              flex: 1, minWidth: '180px', fontSize: '13px',
              outline: 'none', background: 'transparent', border: 'none',
              color: '#111827', fontFamily: 'inherit',
            }}
          />
        )}
      </div>
      {err && <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#C0392B' }}>{err}</p>}
    </div>
  );
}

export function SendLinkModal(props: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;
  return createPortal(<ModalContent {...props} />, document.body);
}

function ModalContent({ facilityId, lakeId, itemCount, existingToken, onClose, onSuccess }: Props) {
  const [toEmails, setToEmails] = useState<string[]>([]);
  const [toName, setToName] = useState('');
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [expiryDate, setExpiryDate] = useState(defaultExpiry());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentToken, setSentToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const displayToken = sentToken ?? existingToken;
  const secureLink = displayToken ? `${getPortalBase()}/${displayToken}` : '';

  const handleCopy = async () => {
    if (!secureLink) return;
    try { await navigator.clipboard.writeText(secureLink); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* */ }
  };

  const handleSend = async () => {
    if (toEmails.length === 0) { setError('Add a recipient email.'); return; }
    setSending(true); setError(null);
    try {
      const res = await fetch(`/api/irl/${facilityId}/lakes/${lakeId}/links`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ to_email: toEmails[0], to_name: toName.trim(), cc_emails: ccEmails, expiry_date: expiryDate }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error === 'active_link_exists'
          ? 'An active link already exists. Use "Extend Expiry" to update it.'
          : data?.error ?? `HTTP ${res.status}`);
        return;
      }
      setSentToken(data?.response?.token ?? null);
      onSuccess();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send IRL.');
    } finally {
      setSending(false);
    }
  };

  const canSend = toEmails.length > 0 && !sending;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        zIndex: 99999,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#fff',
          borderRadius: '16px',
          boxShadow: '0 32px 80px rgba(0,0,0,0.2)',
          width: '100%',
          maxWidth: '480px',
          height: 'min(620px, calc(100vh - 40px))',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 24px', borderBottom: '1px solid #EAEBF0', flexShrink: 0,
        }}>
          <div>
            <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#111827' }}>Send Document Request Link</p>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#9CA3AF' }}>Share a secure upload link with the counterparty</p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: '32px', height: '32px', borderRadius: '8px', border: 'none',
              background: 'transparent', cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', flexShrink: 0,
            }}
            onMouseEnter={e => (e.currentTarget.style.background = '#F9FAFB')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <HiOutlineXMark style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ flex: '1 1 0', overflowY: 'auto', padding: '20px 24px', minHeight: 0 }}>

          {/* Secure link row */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '7px' }}>
              Secure Upload Link (IRL)
            </label>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              border: '1px solid #EAEBF0', borderRadius: '8px',
              background: '#FAFBFC', padding: '8px 10px 8px 14px',
            }}>
              <span style={{
                flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                fontSize: '12px', color: secureLink ? '#111827' : '#9CA3AF',
                fontFamily: secureLink ? 'monospace' : 'inherit',
              }}>
                {secureLink || '— send IRL below to generate link —'}
              </span>
              <button
                disabled={!secureLink}
                onClick={handleCopy}
                style={{
                  flexShrink: 0, display: 'flex', alignItems: 'center', gap: '5px',
                  padding: '5px 10px', fontSize: '12px', fontWeight: 600,
                  color: copied ? '#27AE60' : '#4F46E5',
                  background: 'none', border: 'none', borderRadius: '6px',
                  cursor: secureLink ? 'pointer' : 'not-allowed',
                  opacity: secureLink ? 1 : 0.4, fontFamily: 'inherit',
                }}
                onMouseEnter={e => { if (secureLink) e.currentTarget.style.background = '#F9FAFB'; }}
                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
              >
                {copied
                  ? <><HiOutlineCheckCircle style={{ width: '15px', height: '15px' }} /> Copied</>
                  : <><HiOutlineDocumentDuplicate style={{ width: '15px', height: '15px' }} /> Copy</>
                }
              </button>
            </div>
          </div>

          {/* Info banner */}
          <div style={{
            marginBottom: '18px', padding: '12px 16px',
            borderRadius: '10px', background: '#F1ECFB', border: '1px solid #E0D5F4',
          }}>
            <p style={{ margin: '0 0 4px', fontSize: '13px', fontWeight: 700, color: '#4A2D80' }}>
              {itemCount} Information Item{itemCount !== 1 ? 's' : ''} Requested
            </p>
            <p style={{ margin: 0, fontSize: '12px', color: '#6B548A', lineHeight: 1.5 }}>
              The counterparty will see the full IRL checklist and can upload each item individually.
            </p>
          </div>

          {/* Expiry */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
              Link Expiry <span style={{ fontWeight: 400, color: '#9CA3AF' }}>(expires at midnight)</span>
            </label>
            <input
              type="date"
              value={expiryDate}
              min={minExpiry()}
              onChange={e => setExpiryDate(e.target.value)}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                padding: '10px 14px', fontSize: '13px', color: '#111827',
                border: '1px solid #DCDEE6', borderRadius: '8px',
                outline: 'none', fontFamily: 'inherit', background: '#fff',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = '#4F46E5'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,69,160,0.1)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = '#DCDEE6'; e.currentTarget.style.boxShadow = 'none'; }}
            />
          </div>

          {/* To */}
          <EmailChipInput
            label="To" required
            chips={toEmails}
            onAdd={e => setToEmails([e])}
            onRemove={e => setToEmails(p => p.filter(x => x !== e))}
            singleOnly
            placeholder="counterparty@company.com — press Enter to add"
          />

          {/* Recipient Name */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
              Recipient Name <span style={{ color: '#9CA3AF', fontWeight: 400 }}>(optional)</span>
            </label>
            <input
              type="text"
              value={toName}
              onChange={e => setToName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                padding: '10px 14px', fontSize: '13px', color: '#111827',
                border: '1.5px solid #DCDEE6', borderRadius: '8px',
                outline: 'none', fontFamily: 'inherit', background: '#fff',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = '#4F46E5'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,69,160,0.1)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = '#DCDEE6'; e.currentTarget.style.boxShadow = 'none'; }}
            />
          </div>

          {/* CC */}
          <EmailChipInput
            label="CC"
            chips={ccEmails}
            onAdd={e => setCcEmails(p => [...p, e])}
            onRemove={e => setCcEmails(p => p.filter(x => x !== e))}
            placeholder="cc@company.com — optional"
          />

          {error && (
            <p style={{ margin: '-8px 0 14px', fontSize: '12px', color: '#C0392B' }}>{error}</p>
          )}

          {/* Send button */}
          <button
            disabled={!canSend}
            onClick={handleSend}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              width: '100%', padding: '12px', fontSize: '14px', fontWeight: 700,
              color: '#fff',
              background: canSend ? '#4F46E5' : '#B0B4D8',
              border: 'none', borderRadius: '10px',
              cursor: canSend ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit', transition: 'background 0.15s',
            }}
            onMouseEnter={e => { if (canSend) e.currentTarget.style.background = '#4338CA'; }}
            onMouseLeave={e => { if (canSend) e.currentTarget.style.background = '#4F46E5'; }}
          >
            <HiOutlinePaperAirplane style={{ width: '17px', height: '17px' }} />
            {sending ? 'Sending…' : 'Send IRL Link'}
          </button>
        </div>
      </div>
    </div>
  );
}
