'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  HiArrowLeft, HiArrowRight, HiOutlinePlus, HiOutlineXCircle,
} from 'react-icons/hi2';
import { CompanySearch, type Company } from '../CompanySearch';

interface Party { name: string; email: string }
interface Template { name: string; s3_key: string; download_url: string | null }

const ENTITY_TYPES = [
  { value: 'Briskblue - India',                        label: 'Briskblue',           sub: 'India',          initials: 'BB'  },
  { value: 'Briskblue - Singapore',                    label: 'Briskblue',           sub: 'Singapore',      initials: 'BB'  },
  { value: 'Stride Fund Advisors LLP - India',         label: 'Stride Fund Advisors',sub: 'India',          initials: 'SFA' },
  { value: 'Stride Ventures Limited - GCC',            label: 'Stride Ventures',     sub: 'GCC',            initials: 'SVL' },
  { value: 'Stride Ventures UK Advisors Limited - UK', label: 'Stride Ventures UK',  sub: 'United Kingdom', initials: 'SVU' },
];

const inputCls = (err?: boolean) =>
  `w-full px-3 py-2 text-[13px] rounded-lg border bg-white focus:outline-none focus:ring-1 placeholder:text-[#B0AEC8] ${
    err
      ? 'border-[#C0392B] focus:border-[#C0392B] focus:ring-[#C0392B]/20'
      : 'border-[#E3E2F0] focus:border-[#4F46E5] focus:ring-[#4F46E5]/20'
  }`;

function isValidEmail(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
}

export default function SendNdaPage() {
  const router = useRouter();

  const [jurisdictions, setJurisdictions] = useState<string[]>([]);
  useEffect(() => {
    fetch('/api/nda/jurisdictions')
      .then(r => r.json())
      .then(j => setJurisdictions((j.response ?? []).map((x: { name: string }) => x.name)))
      .catch(() => {});
  }, []);

  const [company, setCompany]                   = useState<Company | null>(null);
  const [jurisdiction, setJurisdiction]         = useState('');
  const [fundManagerEntity, setFundManagerEntity] = useState('');
  const [ndaSubtype, setNdaSubtype]             = useState('');
  const [entityTemplates, setEntityTemplates]   = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateKey, setTemplateKey]           = useState<string | null>(null);
  const [previewUrl, setPreviewUrl]             = useState<string | null>(null);
  const [validTillPreset, setValidTillPreset]   = useState<'6m' | '1y' | '2y' | 'other' | ''>('');
  const [validTill, setValidTill]               = useState('');
  const [signByDeadline, setSignByDeadline]     = useState('');
  const [strideSignatory, setStrideSignatory]   = useState<Party>({ name: '', email: '' });
  const [counterparties, setCounterparties]     = useState<Party[]>([{ name: '', email: '' }]);
  const [submitting, setSubmitting]             = useState(false);
  const [error, setError]                       = useState<string | null>(null);
  const [fieldErrors, setFieldErrors]           = useState<Record<string, string>>({});

  function selectEntity(value: string) {
    setFundManagerEntity(value);
    setNdaSubtype('');
    setTemplateKey(null);
    setPreviewUrl(null);
    setEntityTemplates([]);
    if (!value) return;
    setLoadingTemplates(true);
    fetch(`/api/nda/templates?fund_manager_entity=${encodeURIComponent(value)}`)
      .then(r => r.json())
      .then(j => setEntityTemplates(j.response ?? []))
      .catch(() => {})
      .finally(() => setLoadingTemplates(false));
  }

  function selectTemplate(t: Template) {
    setNdaSubtype(t.name);
    setTemplateKey(t.s3_key);
    setPreviewUrl(t.download_url);
  }

  const setCp = (i: number, patch: Partial<Party>) =>
    setCounterparties(prev => prev.map((c, idx) => idx === i ? { ...c, ...patch } : c));

  function validate() {
    const errs: Record<string, string> = {};
    if (!company)                              errs.company       = 'Company is required';
    if (!jurisdiction)                         errs.jurisdiction  = 'Jurisdiction is required';
    if (!fundManagerEntity)                    errs.fundManagerEntity = 'Fund manager entity is required';
    if (!validTill)                            errs.validTill     = 'Valid till date is required';
    if (!signByDeadline)                       errs.signByDeadline = 'Sign by deadline is required';
    if (!strideSignatory.name.trim())          errs.strideName    = 'Signatory name is required';
    if (!strideSignatory.email.trim())         errs.strideEmail   = 'Signatory email is required';
    else if (!isValidEmail(strideSignatory.email)) errs.strideEmail = 'Invalid email address';
    counterparties.forEach((c, i) => {
      if (!c.name.trim())                      errs[`cpName_${i}`]  = 'Name is required';
      if (!c.email.trim())                     errs[`cpEmail_${i}`] = 'Email is required';
      else if (!isValidEmail(c.email))         errs[`cpEmail_${i}`] = 'Invalid email address';
    });
    return errs;
  }

  async function handleSend() {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fill in all required fields before sending.');
      return;
    }
    if (!templateKey) {
      setError(!ndaSubtype
        ? 'Select an agreement type before sending.'
        : 'No template uploaded for this agreement type. Upload it via the Templates page.');
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/nda/ndas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: templateKey,
          companyId: company?.id,
          companyName: company?.name,
          jurisdiction: jurisdiction || undefined,
          fundManagerEntity: fundManagerEntity || undefined,
          dateTillSigned: signByDeadline || validTill || undefined,
          partner: strideSignatory,
          counterparties,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      router.push('/dashboard/nda');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send NDA.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: '#F4F4FB' }}>

      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <header
        className="flex items-center justify-between px-6 py-3 shrink-0"
        style={{ background: '#fff', borderBottom: '1px solid #E3E2F0' }}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard/nda')}
            className="flex items-center gap-1.5 text-[13px] font-medium hover:text-[#14234B] transition-colors"
            style={{ color: '#6B6F86' }}
          >
            <HiArrowLeft className="w-4 h-4" />
            Agreements
          </button>
          <span className="w-px h-5" style={{ background: '#E3E2F0' }} />
          <div>
            <h1 className="text-[15px] font-bold" style={{ color: '#14234B' }}>
              Send Non-Disclosure Agreement
            </h1>
            <p className="text-[12px]" style={{ color: '#9A9DB5' }}>
              Choose an agreement type, parties, and send via Zoho Sign
            </p>
          </div>
        </div>
        <button
          onClick={handleSend}
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2 text-[13px] font-semibold text-white rounded-full transition-opacity disabled:opacity-50"
          style={{ background: '#4F46E5' }}
        >
          {submitting ? 'Sending…' : 'Send for signature'}
          <HiArrowRight className="w-4 h-4" />
        </button>
      </header>

      {/* ── Two-panel body ───────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row flex-1 min-h-0">

        {/* Left — Document preview */}
        <div className="flex flex-col overflow-hidden w-full md:w-[44%] h-[45vh] md:h-auto border-b md:border-b-0 md:border-r border-[#E3E2F0]">
          <div
            className="flex items-center justify-between px-5 py-2.5 shrink-0"
            style={{ background: '#1E2140' }}
          >
            <span
              className="text-[11px] font-bold uppercase tracking-[0.18em]"
              style={{ color: 'rgba(255,255,255,0.45)' }}
            >
              Document Preview
            </span>
            {previewUrl && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold flex items-center gap-1 transition-opacity hover:opacity-70"
                style={{ color: 'rgba(255,255,255,0.55)' }}
              >
                Open ↗
              </a>
            )}
          </div>

          <div className="flex-1" style={{ background: '#DDDDE8', overflow: previewUrl ? 'hidden' : 'auto' }}>
            {previewUrl ? (
              <iframe
                src={previewUrl}
                title="Template Preview"
                style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
              />
            ) : (
              <div className="h-full flex items-center justify-center p-10">
                <div className="text-center">
                  {!fundManagerEntity ? (
                    <p style={{ color: '#9A9DB5', fontSize: 13 }}>
                      Select an entity to see available templates
                    </p>
                  ) : loadingTemplates ? (
                    <p style={{ color: '#9A9DB5', fontSize: 13 }}>Loading templates…</p>
                  ) : entityTemplates.length === 0 ? (
                    <>
                      <p className="font-semibold mb-1" style={{ color: '#4A4E66', fontSize: 13 }}>
                        No templates uploaded
                      </p>
                      <p style={{ color: '#9A9DB5', fontSize: 12 }}>
                        Upload a PDF for this entity on the{' '}
                        <a
                          href="/dashboard/nda/templates"
                          className="underline hover:opacity-70"
                          style={{ color: '#4F46E5' }}
                        >
                          Templates page
                        </a>
                      </p>
                    </>
                  ) : (
                    <p style={{ color: '#9A9DB5', fontSize: 13 }}>
                      Select an agreement type to preview
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right — Form */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[540px] space-y-5">

            {/* Step 1 — Agreement Type */}
            <StepCard num={1} title="Agreement Type" sub="Select the Stride entity and NDA subtype">
              <div className="flex flex-col gap-2.5">
                {ENTITY_TYPES.map(({ value, label, sub, initials }) => {
                  const active    = fundManagerEntity === value;
                  const isComplete = active && !!ndaSubtype;

                  return (
                    <div
                      key={value}
                      className="rounded-xl overflow-hidden transition-all duration-150"
                      style={{
                        border: `2px solid ${active ? '#14234B' : '#E3E2F0'}`,
                        boxShadow: active ? '0 4px 16px rgba(20,35,75,0.10)' : 'none',
                      }}
                    >
                      {/* Entity row */}
                      <button
                        onClick={() => selectEntity(value)}
                        className="w-full flex items-center gap-3.5 px-4 py-3.5 text-left"
                        style={{ background: active ? '#F0F2F8' : '#fff' }}
                      >
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0"
                          style={{
                            background: active ? '#14234B' : '#F4F4FB',
                            color: active ? '#fff' : '#6B7280',
                            letterSpacing: '0.1em',
                          }}
                        >
                          {initials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-bold leading-snug" style={{ color: '#14234B' }}>{label}</p>
                          <p className="text-[11px] mt-0.5 flex items-center gap-1.5" style={{ color: '#9A9DB5' }}>
                            <span>{sub}</span>
                            {isComplete && (
                              <>
                                <span style={{ opacity: 0.4 }}>·</span>
                                <span className="font-semibold truncate" style={{ color: '#14234B' }}>{ndaSubtype}</span>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isComplete ? (
                            <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: '#14234B' }}>
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 12 12">
                                <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </div>
                          ) : active && !loadingTemplates && entityTemplates.length > 0 ? (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md" style={{ background: '#F4F4FB', color: '#9A9DB5' }}>
                              {entityTemplates.length}
                            </span>
                          ) : null}
                          <svg
                            className="w-4 h-4 transition-transform duration-200"
                            style={{ color: '#C4C2D8', transform: active ? 'rotate(180deg)' : 'rotate(0deg)' }}
                            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </button>

                      {/* Template expansion */}
                      {active && (
                        <div className="px-4 pb-4" style={{ borderTop: '1px solid #E3E2F0', background: '#F8F9FC' }}>
                          {loadingTemplates ? (
                            <p className="pt-3 text-[12px]" style={{ color: '#9A9DB5' }}>Loading templates…</p>
                          ) : entityTemplates.length === 0 ? (
                            <p className="pt-3 text-[12px]" style={{ color: '#9A9DB5' }}>
                              No templates uploaded for this entity.{' '}
                              <a href="/dashboard/nda/templates" className="underline" style={{ color: '#4F46E5' }}>
                                Upload one
                              </a>
                            </p>
                          ) : (
                            <>
                              <p className="text-[9px] font-bold uppercase tracking-[0.2em] pt-3 pb-2.5" style={{ color: '#9A9DB5' }}>
                                Agreement type
                              </p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {entityTemplates.map((t, idx) => {
                                  const stActive = ndaSubtype === t.name;
                                  const isLastOdd = entityTemplates.length % 2 !== 0 && idx === entityTemplates.length - 1;
                                  return (
                                    <button
                                      key={t.s3_key}
                                      onClick={() => selectTemplate(t)}
                                      className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-left transition-all duration-100"
                                      style={{
                                        gridColumn: isLastOdd ? 'span 2' : undefined,
                                        background: stActive ? '#14234B' : '#fff',
                                        border: `1px solid ${stActive ? '#14234B' : '#E3E2F0'}`,
                                      }}
                                    >
                                      <span className="text-[12px] font-semibold leading-tight" style={{ color: stActive ? '#fff' : '#374151' }}>
                                        {t.name}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </StepCard>

            {/* Step 2 — Counterparty & terms */}
            <StepCard num={2} title="Counterparty & terms" sub="Company, jurisdiction, and timeline">
              <div className="space-y-3">
                <Field label="COMPANY *" error={fieldErrors.company}>
                  <CompanySearch
                    value={company}
                    onChange={(c) => { setCompany(c); if (c) setFieldErrors(p => ({ ...p, company: '' })); }}
                    error={!!fieldErrors.company}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="JURISDICTION *" error={fieldErrors.jurisdiction}>
                    <select
                      className={inputCls(!!fieldErrors.jurisdiction)}
                      value={jurisdiction}
                      onChange={(e) => { setJurisdiction(e.target.value); if (e.target.value) setFieldErrors(p => ({ ...p, jurisdiction: '' })); }}
                    >
                      <option value="">Select</option>
                      {jurisdictions.map(j => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </Field>
                  <Field label="DEAL VALID TILL *" error={fieldErrors.validTill}>
                    <div className="flex gap-2 flex-wrap mb-2">
                      {([['6m', '6 Months'], ['1y', '1 Year'], ['2y', '2 Years'], ['other', 'Other']] as const).map(([key, lbl]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setValidTillPreset(key);
                            if (key !== 'other') {
                              const d = new Date();
                              if (key === '6m') d.setMonth(d.getMonth() + 6);
                              if (key === '1y') d.setFullYear(d.getFullYear() + 1);
                              if (key === '2y') d.setFullYear(d.getFullYear() + 2);
                              setValidTill(d.toISOString().split('T')[0]);
                              setFieldErrors(p => ({ ...p, validTill: '' }));
                            } else {
                              setValidTill('');
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-lg text-[12px] font-semibold border transition-all"
                          style={validTillPreset === key
                            ? { background: '#14234B', color: '#fff', borderColor: '#14234B' }
                            : { background: '#fff', color: '#6B6F86', borderColor: '#E3E2F0' }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {validTillPreset === 'other' && (
                      <input
                        type="date"
                        className={inputCls(!!fieldErrors.validTill)}
                        value={validTill}
                        onChange={(e) => { setValidTill(e.target.value); if (e.target.value) setFieldErrors(p => ({ ...p, validTill: '' })); }}
                      />
                    )}
                    {validTill && validTillPreset !== 'other' && (
                      <p className="text-[12px] mt-1" style={{ color: '#9A9DB5' }}>
                        Expires {new Date(validTill).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    )}
                  </Field>
                  <Field label="SIGN BY DEADLINE *" error={fieldErrors.signByDeadline}>
                    <input
                      type="date"
                      className={inputCls(!!fieldErrors.signByDeadline)}
                      value={signByDeadline}
                      onChange={(e) => { setSignByDeadline(e.target.value); if (e.target.value) setFieldErrors(p => ({ ...p, signByDeadline: '' })); }}
                    />
                  </Field>
                </div>
              </div>
            </StepCard>

            {/* Step 3 — Signatories */}
            <StepCard num={3} title="Signatories" sub="Who signs on each side">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#6B6F86' }}>STRIDE SIGNATORY</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide" style={{ background: '#EEF2FF', color: '#4F46E5' }}>INTERNAL</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <input
                        className={inputCls(!!fieldErrors.strideName)}
                        value={strideSignatory.name}
                        onChange={(e) => { setStrideSignatory(p => ({ ...p, name: e.target.value })); if (e.target.value.trim()) setFieldErrors(p => ({ ...p, strideName: '' })); }}
                        placeholder="Name *"
                      />
                      {fieldErrors.strideName && <p className="text-[11px] mt-1" style={{ color: '#C0392B' }}>{fieldErrors.strideName}</p>}
                    </div>
                    <div>
                      <input
                        className={inputCls(!!fieldErrors.strideEmail)}
                        value={strideSignatory.email}
                        onChange={(e) => { setStrideSignatory(p => ({ ...p, email: e.target.value })); if (isValidEmail(e.target.value)) setFieldErrors(p => ({ ...p, strideEmail: '' })); }}
                        placeholder="Email *"
                      />
                      {fieldErrors.strideEmail && <p className="text-[11px] mt-1" style={{ color: '#C0392B' }}>{fieldErrors.strideEmail}</p>}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#6B6F86' }}>COMPANY SPOC</span>
                    <button
                      onClick={() => setCounterparties(p => [...p, { name: '', email: '' }])}
                      className="flex items-center gap-1 text-[12px] font-semibold hover:opacity-75"
                      style={{ color: '#4F46E5' }}
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {counterparties.map((c, i) => (
                      <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-start">
                        <div>
                          <input
                            className={inputCls(!!fieldErrors[`cpName_${i}`])}
                            value={c.name}
                            onChange={(e) => { setCp(i, { name: e.target.value }); if (e.target.value.trim()) setFieldErrors(p => ({ ...p, [`cpName_${i}`]: '' })); }}
                            placeholder="Name *"
                          />
                          {fieldErrors[`cpName_${i}`] && <p className="text-[11px] mt-1" style={{ color: '#C0392B' }}>{fieldErrors[`cpName_${i}`]}</p>}
                        </div>
                        <div>
                          <input
                            className={inputCls(!!fieldErrors[`cpEmail_${i}`])}
                            value={c.email}
                            onChange={(e) => { setCp(i, { email: e.target.value }); if (isValidEmail(e.target.value)) setFieldErrors(p => ({ ...p, [`cpEmail_${i}`]: '' })); }}
                            placeholder="Email *"
                          />
                          {fieldErrors[`cpEmail_${i}`] && <p className="text-[11px] mt-1" style={{ color: '#C0392B' }}>{fieldErrors[`cpEmail_${i}`]}</p>}
                        </div>
                        <button
                          disabled={counterparties.length === 1}
                          onClick={() => setCounterparties(p => p.filter((_, j) => j !== i))}
                          className="text-[#B0AEC8] hover:text-[#C0392B] disabled:opacity-30 transition-colors mt-2"
                        >
                          <HiOutlineXCircle className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </StepCard>

            {error && (
              <p className="text-[12px] px-1" style={{ color: '#C0392B' }}>{error}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepCard({ num, title, sub, children }: { num: number; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-5" style={{ background: '#fff', border: '1px solid #E3E2F0' }}>
      <div className="flex items-start gap-3 mb-4">
        <span className="w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-bold text-white shrink-0 mt-0.5" style={{ background: '#4F46E5' }}>
          {num}
        </span>
        <div>
          <h3 className="text-[14px] font-bold" style={{ color: '#14234B' }}>{title}</h3>
          <p className="text-[12px]" style={{ color: '#9A9DB5' }}>{sub}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Field({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: error ? '#C0392B' : '#6B6F86' }}>
        {label}
      </label>
      {children}
      {error && <p className="text-[11px] mt-1" style={{ color: '#C0392B' }}>{error}</p>}
    </div>
  );
}
