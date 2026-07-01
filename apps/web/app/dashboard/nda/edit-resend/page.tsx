'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  HiOutlineArrowLeft, HiOutlinePlus, HiOutlineXCircle,
  HiPaperAirplane, HiOutlineArrowPath, HiOutlineDocumentText,
} from 'react-icons/hi2';

interface Party { name: string; email: string }

type NdaDetail = {
  id: number; status: string; company_name: string | null; title: string | null;
  nda_type: string | null; jurisdiction: string | null; fund_manager_entity: string | null;
  date_till_signed: string | null; obligations: string | null;
  recipients: Array<{ id: number; name: string; email: string; side: string }>;
};

const NDA_TYPES = [
  { value: 'mutual',       label: 'Mutual' },
  { value: 'oneway',       label: 'One-Way' },
  { value: 'coinvesting',  label: 'Co-Investing' },
  { value: 'counterparty', label: 'Counterparty' },
];

const inputCls =
  'w-full px-3 py-2 text-[13px] rounded-lg border border-[#E3E2F0] bg-white focus:border-[#4F46E5] focus:outline-none focus:ring-1 focus:ring-[#4F46E5]/20 placeholder:text-[#B0AEC8]';

const esc = (s: string) =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const longDate = (s: string | null | undefined) => {
  if (!s) return '__________';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '__________'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
};

export default function EditResendPage() {
  const router = useRouter();
  const params = useSearchParams();
  const ndaId = params.get('id');

  const [nda, setNda] = useState<NdaDetail | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jurisdictions, setJurisdictions] = useState<string[]>([]);

  // Editable fields
  const [ndaType, setNdaType] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [obligations, setObligations] = useState('');
  const [dateTillSigned, setDateTillSigned] = useState('');
  const [strideSignatory, setStrideSignatory] = useState<Party>({ name: '', email: '' });
  const [counterparties, setCounterparties] = useState<Party[]>([{ name: '', email: '' }]);

  // Document preview: rebuilt from the form whenever docKey bumps (mount, nda load,
  // or "Regenerate from fields"). Between rebuilds the preview stays directly editable.
  const [docKey, setDocKey] = useState(0);

  useEffect(() => {
    fetch('/api/nda/jurisdictions')
      .then(r => r.json())
      .then(j => setJurisdictions((j.response ?? []).map((x: { name: string }) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!ndaId) return;
    fetch(`/api/nda/ndas/${ndaId}`)
      .then((r) => r.json())
      .then((j) => {
        const d: NdaDetail = j.response;
        if (!d) return;
        setNda(d);
        if (d.nda_type) setNdaType(d.nda_type);
        if (d.jurisdiction) setJurisdiction(d.jurisdiction);
        if (d.obligations) setObligations(d.obligations);
        if (d.date_till_signed) setDateTillSigned(d.date_till_signed.slice(0, 10));
        const stride = d.recipients.find((r) => r.side === 'stride' || r.side === 'internal' || r.side === 'disclosing');
        const cps = d.recipients.filter((r) => !(r.side === 'stride' || r.side === 'internal' || r.side === 'disclosing'));
        if (stride) setStrideSignatory({ name: stride.name, email: stride.email });
        if (cps.length > 0) setCounterparties(cps.map((c) => ({ name: c.name, email: c.email })));
        setDocKey((k) => k + 1); // fill the preview from the loaded NDA
      })
      .catch(() => {});
  }, [ndaId]);

  const setCp = (i: number, patch: Partial<Party>) =>
    setCounterparties((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const companyLabel = nda?.company_name ?? nda?.title ?? (ndaId ? `NDA #${ndaId}` : 'NDA');

  // Build the document HTML from the current field values (captured when docKey changes).
  const docHtml = useMemo(() => {
    const typeLabel = NDA_TYPES.find((t) => t.value === ndaType)?.label ?? 'Mutual';
    const fund = nda?.fund_manager_entity ?? 'Stride Ventures';
    const cps = counterparties.filter((c) => c.name.trim());
    const h = (t: string) =>
      `<h3 style="font-size:13px;font-weight:700;color:#14234B;margin:18px 0 6px;font-family:Georgia,serif">${t}</h3>`;
    const p = (t: string) => `<p style="margin:0 0 10px">${t}</p>`;
    const sigCell = (label: string, party: Party | undefined) => `
      <td style="width:50%;vertical-align:top;padding:14px 16px 0 0">
        <div style="font-size:11px;color:#9A9DB5;text-transform:uppercase;letter-spacing:.06em;margin-bottom:22px">${label}</div>
        <div style="border-top:1px solid #14234B;padding-top:4px">
          <b>${esc(party?.name || '____________________')}</b>
          <div style="font-size:11px;color:#6B6F86">${esc(party?.email || '')}</div>
        </div>
      </td>`;
    const cpRows = cps.length
      ? cps.map((c) => sigCell('Receiving Party', c)).join('')
      : sigCell('Receiving Party', undefined);

    return [
      `<h1 style="font-size:17px;font-weight:800;letter-spacing:.02em;color:#14234B;text-align:center;margin:0 0 4px;font-family:Georgia,serif">NON-DISCLOSURE AGREEMENT</h1>`,
      `<p style="text-align:center;font-size:11px;color:#9A9DB5;margin:0 0 20px">${esc(typeLabel)} · ${esc(jurisdiction || 'India')}</p>`,
      p(`This ${esc(typeLabel)} Non-Disclosure Agreement (the &ldquo;Agreement&rdquo;) is entered into as of <b>${longDate(new Date().toISOString())}</b> by and between <b>${esc(fund)}</b> (the &ldquo;Disclosing Party&rdquo;) and <b>${esc(companyLabel)}</b> (the &ldquo;Receiving Party&rdquo;), collectively the &ldquo;Parties&rdquo;.`),
      h('1. Confidential Information'),
      p('&ldquo;Confidential Information&rdquo; means any non-public information disclosed by one Party to the other, whether orally, in writing, or by inspection of tangible objects, including business plans, financials, and technical data.'),
      h('2. Obligations of the Parties'),
      p(esc(obligations || 'Each Party shall hold the other Party&rsquo;s Confidential Information in strict confidence, shall not disclose it to third parties, and shall use it solely for the purpose of evaluating the potential transaction between the Parties.')),
      h('3. Term'),
      p(`This Agreement shall remain in effect for twenty-four (24) months from the effective date. The Parties shall execute this Agreement on or before <b>${longDate(dateTillSigned)}</b>.`),
      h('4. Governing Law'),
      p(`This Agreement shall be governed by and construed in accordance with the laws of <b>${esc(jurisdiction || 'India')}</b>, without regard to its conflict-of-laws principles.`),
      h('5. Signatories'),
      `<table style="width:100%;border-collapse:collapse;margin-top:4px"><tr>${sigCell('Disclosing Party', strideSignatory)}${cpRows}</tr></table>`,
    ].join('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey]);

  async function handleResend() {
    if (!ndaId) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/nda/ndas/${ndaId}/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ndaType: ndaType || undefined,
          jurisdiction: jurisdiction || undefined,
          obligations: obligations || undefined,
          dateTillSigned: dateTillSigned || undefined,
          partner: strideSignatory.name ? strideSignatory : undefined,
          counterparties: counterparties.filter((c) => c.name && c.email),
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error ?? `HTTP ${res.status}`);
      router.push('/dashboard/nda');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to resend NDA.');
      setSending(false);
    }
  }

  return (
    <div className="min-h-full px-8 py-7 max-w-[1180px] mx-auto" style={{ background: '#F4F4FB' }}>

      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => router.back()}
          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white transition-colors"
          style={{ color: '#6B6F86' }}
        >
          <HiOutlineArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[18px] font-bold" style={{ color: '#14234B' }}>Edit &amp; Resend</p>
          <p className="text-[13px]" style={{ color: '#9A9DB5' }}>{companyLabel}</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 rounded-xl text-[13px]" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

        {/* ── Left: editable document ─────────────────────────────────── */}
        <div className="lg:sticky lg:top-6 self-start">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[12px] font-semibold flex items-center gap-1.5" style={{ color: '#4A4E66' }}>
              <HiOutlineDocumentText className="w-4 h-4" style={{ color: '#4F46E5' }} />
              Document
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold" style={{ color: '#157F52', background: '#E7F5EE' }}>EDITABLE</span>
            </p>
            <button onClick={() => setDocKey((k) => k + 1)}
              className="flex items-center gap-1 text-[12px] font-medium" style={{ color: '#4F46E5' }}>
              <HiOutlineArrowPath className="w-3.5 h-3.5" /> Regenerate from details
            </button>
          </div>

          <div className="rounded-2xl border overflow-hidden" style={{ borderColor: '#E3E2F0', background: '#fff', boxShadow: '0 1px 3px rgba(15,23,42,0.06)' }}>
            <div className="px-4 py-2 flex items-center gap-2 border-b" style={{ borderColor: '#EEEDF6', background: '#FAFAFE' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#4F46E5' }} />
              <span className="text-[12px] font-semibold truncate" style={{ color: '#14234B' }}>{companyLabel} — NDA draft</span>
            </div>
            <div
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              className="px-9 py-8 text-[13px] leading-[1.7] outline-none overflow-y-auto"
              style={{ color: '#1F2440', fontFamily: 'Georgia, "Times New Roman", serif', maxHeight: '68vh' }}
              dangerouslySetInnerHTML={{ __html: docHtml }}
            />
          </div>
          <p className="text-[11px] mt-2" style={{ color: '#9A9DB5' }}>
            Prototype preview — click anywhere in the document to edit its text directly.
            &ldquo;Regenerate from details&rdquo; rebuilds it from the details on the right.
          </p>
        </div>

        {/* ── Right: details ──────────────────────────────────────────── */}
        <div className="flex flex-col gap-6">

          {/* NDA Type */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5" style={{ color: '#4A4E66' }}>NDA Type</label>
            <select value={ndaType} onChange={(e) => setNdaType(e.target.value)} className={inputCls}>
              <option value="">— Select type —</option>
              {NDA_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Jurisdiction */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5" style={{ color: '#4A4E66' }}>Jurisdiction</label>
            <select className={inputCls} value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
              <option value="">— Select jurisdiction —</option>
              {jurisdictions.map(j => <option key={j} value={j}>{j}</option>)}
            </select>
          </div>

          {/* Sign-by date */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5" style={{ color: '#4A4E66' }}>Sign-by deadline</label>
            <input type="date" className={inputCls} value={dateTillSigned} onChange={(e) => setDateTillSigned(e.target.value)} />
          </div>

          {/* Obligations */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5" style={{ color: '#4A4E66' }}>Key obligations / notes</label>
            <textarea rows={3} className={inputCls} placeholder="Optional notes for signatories…"
              value={obligations} onChange={(e) => setObligations(e.target.value)} />
          </div>

          {/* Stride signatory */}
          <div>
            <p className="text-[13px] font-semibold mb-2" style={{ color: '#14234B' }}>Stride signatory</p>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" placeholder="Name" className={inputCls}
                value={strideSignatory.name} onChange={(e) => setStrideSignatory((p) => ({ ...p, name: e.target.value }))} />
              <input type="email" placeholder="Email" className={inputCls}
                value={strideSignatory.email} onChange={(e) => setStrideSignatory((p) => ({ ...p, email: e.target.value }))} />
            </div>
          </div>

          {/* Company SPOC */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[13px] font-semibold" style={{ color: '#14234B' }}>Company SPOC</p>
              <button onClick={() => setCounterparties((p) => [...p, { name: '', email: '' }])}
                className="flex items-center gap-1 text-[12px] font-medium" style={{ color: '#4F46E5' }}>
                <HiOutlinePlus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {counterparties.map((cp, i) => (
                <div key={i} className="grid grid-cols-2 gap-3 items-center">
                  <input type="text" placeholder="Name" className={inputCls}
                    value={cp.name} onChange={(e) => setCp(i, { name: e.target.value })} />
                  <div className="flex gap-2">
                    <input type="email" placeholder="Email" className={`${inputCls} flex-1`}
                      value={cp.email} onChange={(e) => setCp(i, { email: e.target.value })} />
                    {counterparties.length > 1 && (
                      <button onClick={() => setCounterparties((p) => p.filter((_, idx) => idx !== i))}
                        className="text-[#C0392B] hover:opacity-70">
                        <HiOutlineXCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button onClick={() => router.back()}
              className="px-5 py-2.5 rounded-xl text-[13px] font-semibold border"
              style={{ borderColor: '#E3E2F0', color: '#4A4E66' }}>
              Cancel
            </button>
            <button onClick={handleResend} disabled={sending}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold text-white disabled:opacity-50"
              style={{ background: '#14234B' }}>
              <HiPaperAirplane className="w-4 h-4" />
              {sending ? 'Sending…' : 'Resend NDA'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
