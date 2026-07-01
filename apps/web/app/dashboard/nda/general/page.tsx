'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  HiArrowLeft, HiArrowRight, HiOutlinePlus, HiOutlineXCircle,
  HiOutlineArrowUpTray, HiOutlineDocumentText,
} from 'react-icons/hi2';
import { CompanySearch, type Company } from '../CompanySearch';

interface Enums {
  jurisdictions: { id: number; name: string }[];
  fundManagerEntities: { id: number; name: string }[];
}

const DOC_TYPES = [
  'Term Sheet', 'SHA', 'SPA', 'CCPS Agreement', 'Convertible Note',
  'LOI', 'MOU', 'Employment Agreement', 'Consulting Agreement', 'Other',
];

const inputCls =
  'w-full px-3 py-2 text-[13px] rounded-lg border border-[#E3E2F0] bg-white focus:border-[#4F46E5] focus:outline-none focus:ring-1 focus:ring-[#4F46E5]/20 placeholder:text-[#B0AEC8]';

export default function SendGeneralDocPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [enums, setEnums] = useState<Enums | null>(null);

  const [company, setCompany] = useState<Company | null>(null);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('');
  const [dateTillSigned, setDateTillSigned] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [strideSignatories, setStrideSignatories] = useState<{ name: string; email: string }[]>([{ name: '', email: '' }]);
  const [counterpartySignatories, setCounterpartySignatories] = useState<{ name: string; email: string }[]>([{ name: '', email: '' }]);
  const [jurisdiction, setJurisdiction] = useState('');
  const [fundManagerEntity, setFundManagerEntity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/nda/enums')
      .then((r) => r.json())
      .then((j) => setEnums(j.response ?? null))
      .catch(() => {});
  }, []);

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    const ext = f?.name.toLowerCase().slice(f.name.lastIndexOf('.'));
    if (f && ['.doc', '.docx'].includes(ext ?? '')) setFile(f);
  }

  async function handleSend() {
    const allSignees = [
      ...strideSignatories.filter((s) => s.name.trim() && s.email.trim()),
      ...counterpartySignatories.filter((s) => s.name.trim() && s.email.trim()),
    ];
    if (!file)            { setError('Please upload a document.'); return; }
    if (!docName.trim())  { setError('Document name is required.'); return; }
    if (!dateTillSigned)  { setError('Sign-by date is required.'); return; }
    if (allSignees.length === 0) { setError('Add at least one signatory.'); return; }

    setSubmitting(true);
    setError(null);
    try {
      const startRes = await fetch('/api/nda/uploads/start', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, contentType: 'application/octet-stream' }),
      });
      if (!startRes.ok) throw new Error('Could not start upload');
      const { response: { uploadUrl, key, contentType: uploadContentType } } = await startRes.json();

      const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': uploadContentType }, body: file });
      if (!put.ok) throw new Error('File upload failed');

      const res = await fetch('/api/nda/general-documents', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key,
          name: docName.trim(),
          dateTillSigned,
          signees: allSignees,
          companyId: company?.id,
          companyName: company?.name,
          jurisdiction: jurisdiction || undefined,
          fundManagerEntity: fundManagerEntity || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      router.push('/dashboard/nda');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send document.');
    } finally {
      setSubmitting(false);
    }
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
            <HiArrowLeft className="w-4 h-4" />
            Agreements
          </button>
          <span className="w-px h-5" style={{ background: '#E3E2F0' }} />
          <div>
            <h1 className="text-[15px] font-bold" style={{ color: '#14234B' }}>
              Send General Document
            </h1>
            <p className="text-[12px]" style={{ color: '#9A9DB5' }}>
              Send any document for e-signature · powered by Zoho Sign
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            className="px-4 py-2 text-[13px] font-semibold rounded-full border transition-colors hover:bg-[#F6F5FC]"
            style={{ borderColor: '#E3E2F0', color: '#4A4E66' }}
          >
            Save draft
          </button>
          <button
            onClick={handleSend}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2 text-[13px] font-semibold text-white rounded-full transition-opacity disabled:opacity-50"
            style={{ background: '#4F46E5' }}
          >
            {submitting ? 'Sending…' : 'Send for signature'}
            <HiArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── Two-panel body ────────────────────────────────────────────── */}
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
            <span className="text-[12px] font-mono" style={{ color: 'rgba(255,255,255,0.35)' }}>
              1 / 3
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-8" style={{ background: '#DDDDE8' }}>
            {file ? (
              <div className="bg-white shadow-md rounded mx-auto flex items-center justify-center" style={{ maxWidth: 500, minHeight: 600 }}>
                <div className="flex flex-col items-center gap-3 p-10">
                  <HiOutlineDocumentText className="w-12 h-12" style={{ color: '#4F46E5' }} />
                  <p className="text-[13px] font-semibold text-center" style={{ color: '#14234B' }}>{file.name}</p>
                  <p className="text-[11px]" style={{ color: '#9A9DB5' }}>PDF preview not available in browser</p>
                </div>
              </div>
            ) : (
              <div
                className="bg-white shadow-md rounded mx-auto"
                style={{ maxWidth: 500, padding: '40px 44px', fontFamily: 'Georgia, Times, serif', fontSize: 11, color: '#1a1a2e', lineHeight: 1.65 }}
              >
                {/* Letterhead */}
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="w-8 h-8 rounded flex items-center justify-center text-white font-bold shrink-0"
                    style={{ background: '#14234B', fontSize: 10 }}
                  >
                    SV
                  </div>
                  <span
                    className="font-bold tracking-widest uppercase"
                    style={{ fontSize: 10, color: '#14234B', fontFamily: 'Inter, system-ui, sans-serif' }}
                  >
                    STRIDE VENTURES
                  </span>
                </div>
                <hr style={{ borderColor: '#E9E6DD', marginBottom: 18 }} />

                <h2
                  className="text-center font-bold uppercase tracking-wider mb-4"
                  style={{ fontSize: 12, fontFamily: 'Inter, system-ui, sans-serif' }}
                >
                  {docName || 'General Document'}
                </h2>

                <p className="mb-3">
                  This Non-Disclosure Agreement (<strong>"Agreement"</strong>) is entered into by
                  and between <strong>Stride Ventures India Advisors LLP</strong> as of{' '}
                  <span style={{ color: '#4F46E5', borderBottom: '1px dashed #4F46E5' }}>Party</span>.
                </p>
                <p className="mb-3">
                  <strong>Confidential Information.</strong> Each party may disclose certain
                  proprietary and confidential information to the other Party in connection with the
                  proposed transaction.
                </p>
                <p className="mb-3">
                  This Agreement remains in effect until{' '}
                  <span style={{ color: '#4F46E5', borderBottom: '1px dashed #4F46E5' }}>Valid Till</span>{' '}
                  unless terminated earlier in writing.
                </p>
                <p className="mb-6">
                  <strong>Obligations.</strong> Each party agrees to hold all Confidential
                  Information in strict confidence, not disclose it to third parties without prior
                  written consent, and use it solely for evaluating the proposed transaction.
                </p>

                {/* Signature block */}
                <div
                  className="grid grid-cols-2 gap-6 pt-5"
                  style={{ borderTop: '1px solid #E9E6DD', marginTop: 12 }}
                >
                  {['FOR STRIDE VENTURES', 'FOR COUNTERPARTY'].map((side) => (
                    <div key={side}>
                      <p
                        className="font-bold uppercase tracking-wider mb-3"
                        style={{ fontSize: 8, color: '#9A9DB5', fontFamily: 'Inter, system-ui, sans-serif' }}
                      >
                        {side}
                      </p>
                      <div style={{ borderBottom: '1px solid #CBD5E1', height: 24, marginBottom: 4 }} />
                      <p style={{ fontSize: 8, color: '#B0AEC8', fontFamily: 'Inter, system-ui, sans-serif' }}>
                        Authorised Representative
                      </p>
                      <div style={{ borderBottom: '1px solid #CBD5E1', height: 18, marginTop: 10, marginBottom: 4 }} />
                      <p style={{ fontSize: 8, color: '#B0AEC8', fontFamily: 'Inter, system-ui, sans-serif' }}>
                        Signature · Title
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right — Form */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[540px] space-y-4">

            {/* Document Name */}
            <div className="rounded-2xl p-5" style={{ background: '#fff', border: '1px solid #E3E2F0' }}>
              <Field label="COMPANY *">
                <CompanySearch value={company} onChange={setCompany} />
              </Field>

              <div className="mt-4">
                <Field label="DOCUMENT NAME *">
                  <input
                    className={inputCls}
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="Enter document name..."
                  />
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Field label="DOCUMENT TYPE">
                  <select
                    className={inputCls}
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                  >
                    <option value="">Select document type...</option>
                    {DOC_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </Field>
                <Field label="SIGN BY *">
                  <input
                    type="date"
                    className={inputCls}
                    value={dateTillSigned}
                    onChange={(e) => setDateTillSigned(e.target.value)}
                  />
                </Field>
              </div>

              {/* Upload */}
              <div className="mt-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".doc,.docx"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); }}
                />
                {file ? (
                  <div
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border"
                    style={{ borderColor: '#E3E2F0', background: '#FAFAFE' }}
                  >
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: '#EEF2FF' }}
                    >
                      <HiOutlineDocumentText className="w-5 h-5" style={{ color: '#4F46E5' }} />
                    </div>
                    <p className="flex-1 text-[13px] font-semibold truncate" style={{ color: '#14234B' }}>
                      {file.name}
                    </p>
                    <button onClick={() => setFile(null)} className="text-[#B0AEC8] hover:text-[#C0392B] transition-colors">
                      <HiOutlineXCircle className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleFileDrop}
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed cursor-pointer transition-all hover:border-[#4F46E5] hover:bg-[#FAFAFE]"
                    style={{ borderColor: '#C7C5E0', padding: '28px 20px' }}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ background: '#F4F4FB' }}
                    >
                      <HiOutlineArrowUpTray className="w-5 h-5" style={{ color: '#6B6F86' }} />
                    </div>
                    <p className="text-[13px] font-semibold" style={{ color: '#3A3E57' }}>
                      Upload Document File
                    </p>
                    <p className="text-[11px]" style={{ color: '#9A9DB5' }}>
                      DOC or DOCX only
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Recipients */}
            <div className="rounded-2xl p-5" style={{ background: '#fff', border: '1px solid #E3E2F0' }}>
              <div className="flex items-start gap-3 mb-4">
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-bold text-white shrink-0 mt-0.5"
                  style={{ background: '#4F46E5' }}
                >
                  2
                </span>
                <div>
                  <h3 className="text-[14px] font-bold" style={{ color: '#14234B' }}>Signatories</h3>
                  <p className="text-[12px]" style={{ color: '#9A9DB5' }}>
                    Who signs on each side
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                {/* Stride signatories table */}
                <SignatoryTable
                  label="STRIDE SIGNATORIES"
                  badge={{ text: 'INTERNAL', bg: '#EEF2FF', color: '#4F46E5' }}
                  rows={strideSignatories}
                  onChange={setStrideSignatories}
                />

                {/* Company signatories table */}
                <SignatoryTable
                  label="COMPANY SIGNATORIES"
                  badge={{ text: 'COUNTERPARTY', bg: '#FEF3E2', color: '#C47A1A' }}
                  rows={counterpartySignatories}
                  onChange={setCounterpartySignatories}
                />

                {/* Jurisdiction + Fund Manager */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <Field label="JURISDICTION *">
                    <select
                      className={inputCls}
                      value={jurisdiction}
                      onChange={(e) => setJurisdiction(e.target.value)}
                    >
                      <option value="">Select</option>
                      {enums?.jurisdictions.map((j) => (
                        <option key={j.id} value={j.name}>{j.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="FUND MANAGER ENTITY *">
                    <select
                      className={inputCls}
                      value={fundManagerEntity}
                      onChange={(e) => setFundManagerEntity(e.target.value)}
                    >
                      <option value="">Select</option>
                      {enums?.fundManagerEntities.map((f) => (
                        <option key={f.id} value={f.name}>{f.name}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              </div>
            </div>

            {error && (
              <p className="text-[12px] px-1" style={{ color: '#C0392B' }}>{error}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label
        className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
        style={{ color: '#6B6F86' }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

interface SignatoryRow { name: string; email: string }

function SignatoryTable({
  label,
  badge,
  rows,
  onChange,
}: {
  label: string;
  badge: { text: string; bg: string; color: string };
  rows: SignatoryRow[];
  onChange: (rows: SignatoryRow[]) => void;
}) {
  const set = (i: number, patch: Partial<SignatoryRow>) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () => onChange([...rows, { name: '', email: '' }]);
  const remove = (i: number) => onChange(rows.filter((_, j) => j !== i));

  const thCls = 'px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider';
  const tdCls = 'px-2 py-1.5';

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#6B6F86' }}>
          {label}
        </span>
        <span
          className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide"
          style={{ background: badge.bg, color: badge.color }}
        >
          {badge.text}
        </span>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #E3E2F0' }}>
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: '#F4F4FB', borderBottom: '1px solid #E3E2F0' }}>
              <th className={thCls} style={{ color: '#9A9DB5', width: '40%' }}>Name</th>
              <th className={thCls} style={{ color: '#9A9DB5' }}>Email</th>
              <th style={{ width: 36 }} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={i}
                style={{ borderBottom: i < rows.length - 1 ? '1px solid #F0EFF8' : 'none' }}
              >
                <td className={tdCls}>
                  <input
                    className="w-full px-2.5 py-1.5 text-[13px] rounded-md border focus:outline-none focus:ring-1 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5] placeholder:text-[#C4C2D8]"
                    style={{ color: '#14234B', background: '#FAFAFE', borderColor: '#E3E2F0' }}
                    value={r.name}
                    onChange={(e) => set(i, { name: e.target.value })}
                    placeholder="Full name"
                  />
                </td>
                <td className={tdCls}>
                  <input
                    className="w-full px-2.5 py-1.5 text-[13px] rounded-md border focus:outline-none focus:ring-1 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5] placeholder:text-[#C4C2D8]"
                    style={{ color: '#14234B', background: '#FAFAFE', borderColor: '#E3E2F0' }}
                    value={r.email}
                    onChange={(e) => set(i, { email: e.target.value })}
                    placeholder="email@example.com"
                  />
                </td>
                <td className={tdCls} style={{ textAlign: 'center' }}>
                  <button
                    disabled={rows.length === 1}
                    onClick={() => remove(i)}
                    className="text-[#C4C2D8] hover:text-[#C0392B] disabled:opacity-30 transition-colors"
                  >
                    <HiOutlineXCircle className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          onClick={add}
          className="flex items-center gap-1.5 w-full px-4 py-2.5 text-[12px] font-semibold transition-colors hover:bg-[#F4F4FB]"
          style={{ color: '#6B6F86', borderTop: '1px solid #F0EFF8' }}
        >
          <HiOutlinePlus className="w-3.5 h-3.5" />
          Add row
        </button>
      </div>
    </div>
  );
}
