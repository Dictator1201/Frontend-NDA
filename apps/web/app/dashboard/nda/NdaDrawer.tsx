'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  HiOutlineXMark, HiOutlineArrowTopRightOnSquare,
  HiOutlineDocumentText, HiOutlineUserGroup, HiOutlineClock,
  HiOutlineBuildingOffice2,
} from 'react-icons/hi2';

const STATUS_META: Record<string, { label: string; fg: string; bg: string }> = {
  draft:       { label: 'Draft',       fg: '#766F5D', bg: '#F1EFE9' },
  in_progress: { label: 'In Progress', fg: '#3B45A0', bg: '#EDEDF7' },
  completed:   { label: 'Completed',   fg: '#157F52', bg: '#E7F5EE' },
  declined:    { label: 'Declined',    fg: '#C0392B', bg: '#FBECEA' },
  expired:     { label: 'Expired',     fg: '#B0892A', bg: '#FBF7EC' },
  recalled:    { label: 'Recalled',    fg: '#9A5BC0', bg: '#F4ECFB' },
  pending:     { label: 'Pending',     fg: '#3B45A0', bg: '#EDEDF7' },
  signed:      { label: 'Signed',      fg: '#157F52', bg: '#E7F5EE' },
};
const NDA_TYPE_LABEL: Record<string, string> = { oneway: 'One-way', mutual: 'Mutual', coinvesting: 'Co-investing', counterparty: 'Counterparty' };
const fmtDate = (s: string | null) => {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const fmtShort = (s: string | null) => {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

function Pill({ status }: { status: string }) {
  const m = STATUS_META[status] ?? { label: status, fg: '#766F5D', bg: '#F1EFE9' };
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold" style={{ color: m.fg, background: m.bg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.fg }} />{m.label}
    </span>
  );
}

function SectionHead({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span style={{ color: '#14234B' }}>{icon}</span>
      <span className="text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: '#14234B' }}>{title}</span>
      <span className="flex-1 h-px" style={{ background: '#EEEDF6' }} />
    </div>
  );
}

type Detail = {
  id: number; status: string; title: string | null; company_name: string | null; nda_type: string | null;
  jurisdiction: string | null; fund_manager_entity: string | null; obligations: string | null;
  zoho_request_id: string | null; date_till_signed: string | null; created_at: string | null; last_status_at: string | null;
  recipients: { id: number; name: string; email: string; type: string; side: string | null; status: string; signed_at: string | null }[];
  documents: { id: number; kind: string; created_at: string }[];
  events?: { id: number; received_at: string; payload: Record<string, unknown> }[];
};

export function NdaDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const [entered, setEntered] = useState(false);
  const [d, setD] = useState<Detail | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ id: number; url: string } | null>(null);

  useEffect(() => { const r = requestAnimationFrame(() => setEntered(true)); return () => cancelAnimationFrame(r); }, []);
  useEffect(() => {
    fetch(`/api/nda/ndas/${id}`).then(r => r.json()).then(j => setD(j.response ?? null)).catch(() => {});
  }, [id]);

  const requestClose = useCallback(() => { setEntered(false); setTimeout(onClose, 260); }, [onClose]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [requestClose]);

  async function loadPreview(docId: number) {
    if (previewDoc?.id === docId) return;
    try {
      const j = await (await fetch(`/api/nda/documents/${docId}/signed-url`)).json();
      if (j.response?.url) setPreviewDoc({ id: docId, url: j.response.url });
    } catch { /* noop */ }
  }

  async function openDoc(docId: number) {
    try {
      const j = await (await fetch(`/api/nda/documents/${docId}/signed-url`)).json();
      if (j.response?.url) window.open(j.response.url, '_blank');
    } catch { /* noop */ }
  }

  const sub = d ? [d.nda_type ? (NDA_TYPE_LABEL[d.nda_type] ?? d.nda_type) : null, d.jurisdiction, d.fund_manager_entity].filter(Boolean).join(' · ') : '';
  const firstDoc = d?.documents?.[0];

  // Auto-load preview of first document
  useEffect(() => {
    if (firstDoc) loadPreview(firstDoc.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDoc?.id]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ background: 'rgba(20,35,75,0.45)' }}
      onClick={e => { if (e.target === e.currentTarget) requestClose(); }}
    >
      <div
        className="w-full max-w-[1100px] h-[85vh] max-h-[820px] bg-white rounded-2xl flex flex-col overflow-hidden transition-all duration-260 ease-out"
        style={{
          boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
          opacity: entered ? 1 : 0,
          transform: entered ? 'scale(1) translateY(0)' : 'scale(0.97) translateY(12px)',
        }}
      >
        {/* ── Modal header ── */}
        <div className="flex items-center justify-between px-6 py-4 shrink-0" style={{ borderBottom: '1px solid #EEEDF6' }}>
          <div className="min-w-0 flex items-center gap-3">
            <p className="text-[17px] font-bold truncate" style={{ color: '#14234B' }}>
              {d?.company_name ?? d?.title ?? `NDA #${id}`}
            </p>
            {sub && <span className="text-[12px] truncate hidden sm:block" style={{ color: '#9A9DB5' }}>{sub}</span>}
            {d && <Pill status={d.status} />}
          </div>
          <button onClick={requestClose} className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-[#F6F5FC] shrink-0 ml-4" style={{ color: '#6B6F86' }}>
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* ── Two-panel body ── */}
        <div className="flex-1 flex overflow-hidden min-h-0">

          {/* Left — document preview (55%) */}
          <div className="flex flex-col" style={{ width: '55%', borderRight: '1px solid #EEEDF6', background: '#F4F4FB' }}>
            {previewDoc ? (
              <iframe
                src={previewDoc.url}
                className="flex-1 w-full border-0"
                title="Document preview"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-3" style={{ color: '#B0AEC8' }}>
                <HiOutlineDocumentText className="w-10 h-10" />
                <p className="text-[13px] font-medium">
                  {d ? (d.documents.length === 0 ? 'No documents attached' : 'Loading preview…') : 'Loading…'}
                </p>
              </div>
            )}

            {/* Document switcher strip */}
            {d && d.documents.length > 1 && (
              <div className="shrink-0 flex gap-2 px-4 py-3 overflow-x-auto" style={{ borderTop: '1px solid #EEEDF6', background: '#fff' }}>
                {d.documents.map(doc => (
                  <button key={doc.id} onClick={() => loadPreview(doc.id)}
                    className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors"
                    style={previewDoc?.id === doc.id
                      ? { background: '#14234B', color: '#fff' }
                      : { background: '#EEEDF6', color: '#4A4E66' }}>
                    <HiOutlineDocumentText className="w-3.5 h-3.5" />
                    <span className="capitalize">{doc.kind.replace(/_/g, ' ')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right — summary (45%) */}
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
            {!d ? (
              <p className="text-[13px] text-center py-10" style={{ color: '#9A9DB5' }}>Loading…</p>
            ) : (
              <>
                {/* Mini stat row */}
                <div className="flex gap-6 pb-5" style={{ borderBottom: '1px solid #EEEDF6' }}>
                  {[
                    { label: 'Last signed',  value: fmtDate(d.last_status_at) },
                    { label: 'Created',      value: fmtShort(d.created_at) },
                    { label: 'Signatories',  value: String(d.recipients.length) },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#B0AEC8' }}>{label}</p>
                      <p className="text-[14px] font-semibold mt-0.5" style={{ color: '#3A3E57' }}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Details */}
                <section>
                  <SectionHead icon={<HiOutlineBuildingOffice2 className="w-4 h-4" />} title="Details" />
                  <dl className="space-y-3">
                    {[
                      ['Type',               d.nda_type ? (NDA_TYPE_LABEL[d.nda_type] ?? d.nda_type) : '—'],
                      ['Jurisdiction',       d.jurisdiction ?? '—'],
                      ['Fund entity',        d.fund_manager_entity ?? '—'],
                      ['Last signing date',  fmtDate(d.last_status_at)],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-start justify-between gap-4">
                        <dt className="text-[12px] font-semibold shrink-0" style={{ color: '#9A9DB5' }}>{k}</dt>
                        <dd className="text-[13px] text-right" style={{ color: '#3A3E57' }}>{v}</dd>
                      </div>
                    ))}
                    {d.obligations && (
                      <div>
                        <dt className="text-[12px] font-semibold mb-1" style={{ color: '#9A9DB5' }}>Obligations</dt>
                        <dd className="text-[13px] leading-relaxed p-3 rounded-xl" style={{ color: '#3A3E57', background: '#F8F7FE' }}>{d.obligations}</dd>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Recipients */}
                <section>
                  <SectionHead icon={<HiOutlineUserGroup className="w-4 h-4" />} title={`Recipients (${d.recipients.length})`} />
                  {d.recipients.length === 0
                    ? <p className="text-[13px]" style={{ color: '#B0AEC8' }}>No recipients recorded.</p>
                    : (
                      <div className="space-y-2">
                        {d.recipients.map(r => (
                          <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-3" style={{ border: '1px solid #EEEDF6' }}>
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold truncate" style={{ color: '#14234B' }}>{r.name}</p>
                              <p className="text-[12px] truncate" style={{ color: '#9A9DB5' }}>
                                {r.email}
                                {r.side && <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase" style={{ background: r.side === 'internal' ? '#EEF2FF' : '#F0FDF4', color: r.side === 'internal' ? '#4F46E5' : '#157F52' }}>{r.side}</span>}
                              </p>
                              {r.signed_at && <p className="text-[11px] mt-0.5 font-mono" style={{ color: '#B0AEC8' }}>Signed {fmtDate(r.signed_at)}</p>}
                            </div>
                            <Pill status={r.status} />
                          </div>
                        ))}
                      </div>
                    )
                  }
                </section>

                {/* Activity — only shown when events exist */}
                {!!d.events?.length && (
                  <section>
                    <SectionHead icon={<HiOutlineClock className="w-4 h-4" />} title="Activity" />
                    <div className="relative pl-4">
                      <div className="absolute left-[7px] top-2 bottom-2 w-px" style={{ background: '#EEEDF6' }} />
                      <div className="space-y-4">
                        {d.events?.map(ev => (
                          <div key={ev.id} className="relative flex gap-3">
                            <span className="absolute -left-[17px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ background: '#4F46E5' }} />
                            <div>
                              <p className="text-[13px]" style={{ color: '#3A3E57' }}>
                                {(ev.payload?.requests as Record<string, unknown>)?.request_status as string ?? 'Status update'}
                              </p>
                              <p className="text-[11px] font-mono mt-0.5" style={{ color: '#9A9DB5' }}>{fmtDate(ev.received_at)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
