'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  HiArrowLeft, HiArrowRight, HiOutlinePlus, HiOutlineXCircle,
  HiOutlineArrowUpTray, HiOutlineDocumentText, HiOutlineCheckCircle,
  HiOutlineArrowsRightLeft, HiOutlineArrowRight as HiArrowRightOutline,
  HiOutlineUserGroup, HiOutlineBuildingOffice2, HiOutlineMagnifyingGlass,
} from 'react-icons/hi2';
import { CompanySearch, type Company } from '../CompanySearch';


interface Nda {
  id: number;
  company_name: string | null;
  title: string | null;
  nda_type: string | null;
  jurisdiction: string | null;
  fund_manager_entity: string | null;
  date_till_signed: string | null;
  created_at: string | null;
}

interface Party { name: string; email: string }

const NDA_TYPES = [
  { value: 'mutual',       label: 'Mutual',       desc: 'Both parties disclose & receive',          Icon: HiOutlineArrowsRightLeft },
  { value: 'oneway',       label: 'One-Way',       desc: 'Disclosure in one direction only',         Icon: HiArrowRightOutline },
  { value: 'coinvesting',  label: 'Co-Investing',  desc: 'Proceed with a co-investor on a deal',     Icon: HiOutlineUserGroup },
  { value: 'counterparty', label: 'Counterparty',  desc: 'With a platform counterparty / vendor',    Icon: HiOutlineBuildingOffice2 },
];

const NDA_TYPE_LABEL: Record<string, string> = {
  oneway: 'One-way', mutual: 'Mutual', coinvesting: 'Co-investing', counterparty: 'Counterparty',
};

function synthRef(n: Nda) {
  const yr = n.created_at ? new Date(n.created_at).getFullYear() : new Date().getFullYear();
  return `NDA-${yr}-${String(n.id).padStart(4, '0')}`;
}

const inputCls =
  'w-full px-3 py-2 text-[13px] rounded-lg border border-[#E3E2F0] bg-white focus:border-[#4F46E5] focus:outline-none focus:ring-1 focus:ring-[#4F46E5]/20 placeholder:text-[#B0AEC8]';

export default function UploadSignedPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [jurisdictions, setJurisdictions]         = useState<string[]>([]);
  const [fundManagerEntities, setFundManagerEntities] = useState<string[]>([]);
  const [ndas, setNdas]       = useState<Nda[]>([]);
  const [search, setSearch]   = useState('');
  const [selected, setSelected] = useState<Nda | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  // Form fields
  const [file, setFile]                     = useState<File | null>(null);
  const [ndaType, setNdaType]               = useState('mutual');
  const [company, setCompany]               = useState<Company | null>(null);
  const [jurisdiction, setJurisdiction]     = useState('');
  const [fundManagerEntity, setFundManagerEntity] = useState('');
  const [validTill, setValidTill]           = useState('');
  const [signByDeadline, setSignByDeadline] = useState('');
  const [obligations, setObligations]       = useState('');
  const [strideSignatory, setStrideSignatory] = useState<Party>({ name: '', email: '' });
  const [counterparties, setCounterparties] = useState<Party[]>([{ name: '', email: '' }]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [done, setDone]             = useState(false);

  useEffect(() => {
    fetch('/api/nda/jurisdictions')
      .then(r => r.json())
      .then(j => setJurisdictions((j.response ?? []).map((x: { name: string }) => x.name)))
      .catch(() => {});
    fetch('/api/nda/fund-manager-entities')
      .then(r => r.json())
      .then(j => setFundManagerEntities((j.response ?? []).map((x: { name: string }) => x.name)))
      .catch(() => {});
    fetch('/api/nda/ndas?status=in_progress&pageSize=100')
      .then(r => r.json()).then(j => setNdas(j.response?.data ?? [])).catch(() => {});
  }, []);

  // Pre-fill fields when an NDA is selected
  useEffect(() => {
    if (!selected) return;
    if (selected.nda_type)          setNdaType(selected.nda_type);
    if (selected.company_name)      setCompany({ id: '', name: selected.company_name });
    if (selected.jurisdiction)      setJurisdiction(selected.jurisdiction);
    if (selected.fund_manager_entity) setFundManagerEntity(selected.fund_manager_entity);
    if (selected.date_till_signed)  setSignByDeadline(selected.date_till_signed.slice(0, 10));
  }, [selected]);

  const filtered = ndas.filter(n => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (n.company_name ?? '').toLowerCase().includes(q) ||
      (n.title ?? '').toLowerCase().includes(q) ||
      synthRef(n).toLowerCase().includes(q)
    );
  });

  function pickFile(f: File) {
    if (!['.doc', '.docx'].includes(f.name.toLowerCase().slice(f.name.lastIndexOf('.')))) { setError('Only DOC or DOCX files are accepted.'); return; }
    setError(null);
    setFile(f);
  }

  const setCp = (i: number, patch: Partial<Party>) =>
    setCounterparties(prev => prev.map((c, idx) => idx === i ? { ...c, ...patch } : c));

  async function handleSubmit() {
    if (!file) return;
    setSubmitting(true);
    setError(null);
    try {
      // 1. Presigned upload
      const startRes = await fetch('/api/nda/uploads/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
      });
      if (!startRes.ok) throw new Error('Could not start upload');
      const { response: { uploadUrl, key } } = await startRes.json();

      // 2. PUT to S3
      const putRes = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, body: file });
      if (!putRes.ok) throw new Error('File upload failed');

      // 3. Attach to existing NDA if selected, otherwise create a new completed record
      if (selected) {
        // Update metadata then mark complete
        await fetch(`/api/nda/ndas/${selected.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ndaType,
            companyId: company?.id || undefined,
            companyName: company?.name || undefined,
            jurisdiction: jurisdiction || undefined,
            fundManagerEntity: fundManagerEntity || undefined,
            dateTillSigned: signByDeadline || undefined,
            obligations: obligations || undefined,
          }),
        });
        const res = await fetch(`/api/nda/ndas/${selected.id}/upload-signed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key }),
        });
        if (!res.ok) { const d = await res.json().catch(() => null); throw new Error(d?.error ?? `HTTP ${res.status}`); }
      } else {
        // Create a new NDA record in completed state
        const res = await fetch('/api/nda/ndas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key,
            ndaType,
            companyId: company?.id || undefined,
            companyName: company?.name || undefined,
            jurisdiction: jurisdiction || undefined,
            fundManagerEntity: fundManagerEntity || undefined,
            dateTillSigned: signByDeadline || validTill || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
            obligations: obligations || undefined,
            partner: strideSignatory,
            counterparties,
          }),
        });
        if (!res.ok) { const d = await res.json().catch(() => null); throw new Error(d?.error ?? `HTTP ${res.status}`); }
      }

      setDone(true);
      setTimeout(() => router.push('/dashboard/nda'), 1400);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedType = NDA_TYPES.find(t => t.value === ndaType);

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4" style={{ background: '#F4F4FB' }}>
        <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: '#E7F5EE' }}>
          <HiOutlineCheckCircle className="w-8 h-8" style={{ color: '#157F52' }} />
        </div>
        <p className="text-[17px] font-bold" style={{ color: '#14234B' }}>Uploaded successfully</p>
        <p className="text-[13px]" style={{ color: '#9A9DB5' }}>NDA marked as completed · redirecting…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: '#F4F4FB' }}>

      {/* ── Top bar ───────────────────────────────────────────────────── */}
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
            <HiArrowLeft className="w-4 h-4" /> Agreements
          </button>
          <span className="w-px h-5" style={{ background: '#E3E2F0' }} />
          <div>
            <h1 className="text-[15px] font-bold" style={{ color: '#14234B' }}>Upload Signed Document</h1>
            <p className="text-[12px]" style={{ color: '#9A9DB5' }}>
              Attach a countersigned document and record it as a completed NDA
            </p>
          </div>
        </div>
        <button
          onClick={handleSubmit}
          disabled={!file || submitting}
          className="flex items-center gap-2 px-5 py-2 text-[13px] font-semibold text-white rounded-full transition-opacity disabled:opacity-50"
          style={{ background: '#4F46E5' }}
        >
          {submitting ? 'Uploading…' : 'Upload & complete'}
          <HiArrowRight className="w-4 h-4" />
        </button>
      </header>

      {/* ── Two-panel body ────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row flex-1 min-h-0">

        {/* Left — Document preview */}
        <div className="flex flex-col overflow-hidden w-full md:w-[44%] h-[45vh] md:h-auto border-b md:border-b-0 md:border-r border-[#E3E2F0]">
          <div
            className="flex items-center justify-between px-5 py-2.5 shrink-0"
            style={{ background: '#1E2140' }}
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: 'rgba(255,255,255,0.45)' }}>
              Document Preview
            </span>
            <span className="text-[12px] font-mono" style={{ color: 'rgba(255,255,255,0.35)' }}>1 / 4</span>
          </div>

          <div className="flex-1 overflow-y-auto p-8" style={{ background: '#DDDDE8' }}>
            {file ? (
              <div className="bg-white shadow-md rounded mx-auto flex items-center justify-center" style={{ maxWidth: 500, minHeight: 600 }}>
                <div className="flex flex-col items-center gap-3 p-10">
                  <HiOutlineDocumentText className="w-12 h-12" style={{ color: '#4F46E5' }} />
                  <p className="text-[13px] font-semibold text-center" style={{ color: '#14234B' }}>{file.name}</p>
                  <p className="text-[11px]" style={{ color: '#9A9DB5' }}>Signed document ready to upload</p>
                </div>
              </div>
            ) : (
              <div
                className="bg-white shadow-md rounded mx-auto"
                style={{ maxWidth: 500, padding: '40px 44px', fontFamily: 'Georgia, Times, serif', fontSize: 11, color: '#1a1a2e', lineHeight: 1.65 }}
              >
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-8 h-8 rounded flex items-center justify-center text-white font-bold shrink-0" style={{ background: '#14234B', fontSize: 10 }}>SV</div>
                  <span className="font-bold tracking-widest uppercase" style={{ fontSize: 10, color: '#14234B', fontFamily: 'Inter, system-ui, sans-serif' }}>STRIDE VENTURES</span>
                </div>
                <hr style={{ borderColor: '#E9E6DD', marginBottom: 18 }} />
                <h2 className="text-center font-bold uppercase tracking-wider mb-4" style={{ fontSize: 12, fontFamily: 'Inter, system-ui, sans-serif' }}>
                  {selectedType?.label.toUpperCase()} NON-DISCLOSURE AGREEMENT
                </h2>
                <p className="mb-3">This Non-Disclosure Agreement (<strong>"Agreement"</strong>) is entered into by and between <strong>Stride Ventures India Advisors LLP</strong> as of <span style={{ color: '#4F46E5', borderBottom: '1px dashed #4F46E5' }}>Party</span>.</p>
                <p className="mb-3"><strong>Confidential Information.</strong> Each party may disclose certain proprietary and confidential information to the other Party in connection with the proposed transaction.</p>
                <p className="mb-3">This Agreement remains in effect until <span style={{ color: '#4F46E5', borderBottom: '1px dashed #4F46E5' }}>Valid Till</span> unless terminated earlier in writing.</p>
                <p className="mb-6"><strong>Obligations.</strong> Each party agrees to hold all Confidential Information in strict confidence, not disclose it to third parties without prior written consent, and use it solely for evaluating the proposed transaction.</p>
                <div className="grid grid-cols-2 gap-6 pt-5" style={{ borderTop: '1px solid #E9E6DD' }}>
                  {['FOR STRIDE VENTURES', 'FOR COUNTERPARTY'].map(side => (
                    <div key={side}>
                      <p className="font-bold uppercase tracking-wider mb-3" style={{ fontSize: 8, color: '#9A9DB5', fontFamily: 'Inter, system-ui, sans-serif' }}>{side}</p>
                      <div style={{ borderBottom: '1px solid #CBD5E1', height: 24, marginBottom: 4 }} />
                      <p style={{ fontSize: 8, color: '#B0AEC8', fontFamily: 'Inter, system-ui, sans-serif' }}>Authorised Representative</p>
                      <div style={{ borderBottom: '1px solid #CBD5E1', height: 18, marginTop: 10, marginBottom: 4 }} />
                      <p style={{ fontSize: 8, color: '#B0AEC8', fontFamily: 'Inter, system-ui, sans-serif' }}>Signature · Title</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right — Form */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[540px] space-y-5">

            {/* Link to existing NDA (optional) */}
            <StepCard num={null} title="Link to existing NDA" sub="Optional — pre-fills fields and updates the record">
              <div className="relative">
                <button
                  onClick={() => setShowPicker(p => !p)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-[13px] transition-colors hover:bg-[#FAFAFE]"
                  style={{ borderColor: '#E3E2F0', color: selected ? '#14234B' : '#B0AEC8' }}
                >
                  <span className="truncate">
                    {selected
                      ? `${selected.company_name ?? selected.title ?? `NDA #${selected.id}`} · ${synthRef(selected)}`
                      : 'Search and select an in-progress NDA…'}
                  </span>
                  <HiOutlineMagnifyingGlass className="w-4 h-4 shrink-0 ml-2" style={{ color: '#9A9DB5' }} />
                </button>

                {showPicker && (
                  <div className="absolute top-full left-0 right-0 z-20 mt-1 rounded-xl bg-white shadow-xl" style={{ border: '1px solid #E3E2F0' }}>
                    <div className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: '1px solid #F0EFF8' }}>
                      <HiOutlineMagnifyingGlass className="w-4 h-4 shrink-0" style={{ color: '#9A9DB5' }} />
                      <input
                        autoFocus
                        className="flex-1 text-[13px] outline-none placeholder:text-[#B0AEC8]"
                        placeholder="Search…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                      />
                    </div>
                    <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                      <button
                        onClick={() => { setSelected(null); setShowPicker(false); }}
                        className="w-full px-4 py-2.5 text-left text-[13px] hover:bg-[#F4F4FB] transition-colors"
                        style={{ color: '#9A9DB5', borderBottom: '1px solid #F0EFF8' }}
                      >
                        None
                      </button>
                      {filtered.length === 0
                        ? <p className="px-4 py-4 text-[13px] text-center" style={{ color: '#B0AEC8' }}>No in-progress NDAs</p>
                        : filtered.map(n => (
                          <button
                            key={n.id}
                            onClick={() => { setSelected(n); setShowPicker(false); setSearch(''); }}
                            className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-[#F4F4FB] transition-colors"
                            style={{ borderBottom: '1px solid #F0EFF8' }}
                          >
                            <span className="text-[13px] font-medium" style={{ color: '#14234B' }}>
                              {n.company_name ?? n.title ?? `NDA #${n.id}`}
                            </span>
                            <span className="text-[11px] font-mono ml-3 shrink-0" style={{ color: '#9A9DB5' }}>
                              {synthRef(n)}{n.nda_type ? ` · ${NDA_TYPE_LABEL[n.nda_type] ?? n.nda_type}` : ''}
                            </span>
                          </button>
                        ))
                      }
                    </div>
                  </div>
                )}
              </div>
            </StepCard>

            {/* Signed PDF upload */}
            <StepCard num={null} title="Signed Document" sub="Upload the countersigned document">
              <input
                ref={fileInputRef}
                type="file"
                accept=".doc,.docx"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) pickFile(f); }}
              />
              {file ? (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: '#F5F4FF', border: '1px solid #C7C5E0' }}>
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#EEF2FF' }}>
                    <HiOutlineDocumentText className="w-5 h-5" style={{ color: '#4F46E5' }} />
                  </div>
                  <p className="flex-1 text-[13px] font-semibold truncate" style={{ color: '#3730A3' }}>{file.name}</p>
                  <button onClick={() => setFile(null)} className="transition-colors hover:text-[#C0392B]" style={{ color: '#B0AEC8' }}>
                    <HiOutlineXCircle className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed cursor-pointer transition-all hover:border-[#4F46E5] hover:bg-[#FAFAFE]"
                  style={{ borderColor: '#C7C5E0', padding: '24px 20px' }}
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#F4F4FB' }}>
                    <HiOutlineArrowUpTray className="w-5 h-5" style={{ color: '#6B6F86' }} />
                  </div>
                  <p className="text-[13px] font-semibold" style={{ color: '#3A3E57' }}>Click to upload signed document</p>
                  <p className="text-[11px]" style={{ color: '#9A9DB5' }}>DOC or DOCX only</p>
                </div>
              )}
            </StepCard>

            {/* Agreement Type */}
            <StepCard num={1} title="Agreement Type" sub="From the matching Zoho Sign template">
              <div className="grid grid-cols-2 gap-2.5">
                {NDA_TYPES.map(({ value, label, desc, Icon }) => {
                  const active = ndaType === value;
                  return (
                    <button
                      key={value}
                      onClick={() => setNdaType(value)}
                      className="flex flex-col gap-2 p-4 rounded-xl border-2 text-left transition-all"
                      style={active ? { borderColor: '#4F46E5', background: '#F5F4FF' } : { borderColor: '#E3E2F0', background: '#fff' }}
                    >
                      <Icon className="w-5 h-5" style={{ color: active ? '#4F46E5' : '#9A9DB5' }} />
                      <span className="text-[13px] font-semibold" style={{ color: active ? '#3730A3' : '#14234B' }}>{label}</span>
                      <span className="text-[11px]" style={{ color: '#9A9DB5' }}>{desc}</span>
                    </button>
                  );
                })}
              </div>
            </StepCard>

            {/* Counterparty & terms */}
            <StepCard num={2} title="Counterparty & terms" sub="Company, jurisdiction, and timeline">
              <div className="space-y-3">
                <Field label="COMPANY *">
                  <CompanySearch value={company} onChange={setCompany} endpoint="/api/nda/company-names" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="JURISDICTION">
                    <select className={inputCls} value={jurisdiction} onChange={e => setJurisdiction(e.target.value)}>
                      <option value="">Select</option>
                      {jurisdictions.map(j => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </Field>
                  <Field label="FUND MANAGER ENTITY">
                    <select className={inputCls} value={fundManagerEntity} onChange={e => setFundManagerEntity(e.target.value)}>
                      <option value="">Select</option>
                      {fundManagerEntities.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </Field>
                  <Field label="VALID TILL">
                    <input type="date" className={inputCls} value={validTill} onChange={e => setValidTill(e.target.value)} />
                  </Field>
                  <Field label="SIGN BY DEADLINE">
                    <input type="date" className={inputCls} value={signByDeadline} onChange={e => setSignByDeadline(e.target.value)} />
                  </Field>
                </div>
                <Field label="OBLIGATIONS">
                  <textarea className={inputCls + ' resize-none'} rows={3} value={obligations} onChange={e => setObligations(e.target.value)} placeholder="Describe any obligations…" />
                </Field>
              </div>
            </StepCard>

            {/* Signatories */}
            <StepCard num={3} title="Signatories" sub="Who signs on each side">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#6B6F86' }}>STRIDE SIGNATORY</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide" style={{ background: '#EEF2FF', color: '#4F46E5' }}>INTERNAL</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input className={inputCls} value={strideSignatory.name} onChange={e => setStrideSignatory(p => ({ ...p, name: e.target.value }))} placeholder="Name" />
                    <input className={inputCls} value={strideSignatory.email} onChange={e => setStrideSignatory(p => ({ ...p, email: e.target.value }))} placeholder="Email" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#6B6F86' }}>COMPANY SPOC</span>
                    <button
                      onClick={() => setCounterparties(p => [...p, { name: '', email: '' }])}
                      className="flex items-center gap-1 text-[12px] font-semibold hover:opacity-75 transition-opacity"
                      style={{ color: '#4F46E5' }}
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {counterparties.map((c, i) => (
                      <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                        <input className={inputCls} value={c.name} onChange={e => setCp(i, { name: e.target.value })} placeholder="Name" />
                        <input className={inputCls} value={c.email} onChange={e => setCp(i, { email: e.target.value })} placeholder="Email" />
                        <button disabled={counterparties.length === 1} onClick={() => setCounterparties(p => p.filter((_, j) => j !== i))} className="text-[#B0AEC8] hover:text-[#C0392B] disabled:opacity-30 transition-colors">
                          <HiOutlineXCircle className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </StepCard>

            {error && <p className="text-[12px] px-1" style={{ color: '#C0392B' }}>{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepCard({ num, title, sub, children }: { num: number | null; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-5" style={{ background: '#fff', border: '1px solid #E3E2F0' }}>
      <div className="flex items-start gap-3 mb-4">
        {num !== null && (
          <span className="w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-bold text-white shrink-0 mt-0.5" style={{ background: '#4F46E5' }}>{num}</span>
        )}
        <div>
          <h3 className="text-[14px] font-bold" style={{ color: '#14234B' }}>{title}</h3>
          <p className="text-[12px]" style={{ color: '#9A9DB5' }}>{sub}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: '#6B6F86' }}>{label}</label>
      {children}
    </div>
  );
}
