'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { HiArrowLeft, HiOutlinePlus, HiOutlineDocumentText, HiArrowDownTray, HiArrowTopRightOnSquare, HiOutlineXMark, HiOutlineArrowUpTray } from 'react-icons/hi2';

interface Template {
  id: number;
  name: string;
  description: string;
  created_at: string;
  fund_manager_entity: string | null;
  category: 'disclosing' | 'mutual' | 'receiving' | 'triparty' | null;
  is_syndication: boolean;
  s3_key: string;
  download_url: string | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  disclosing: 'Disclosing Party',
  mutual:     'Mutual NDA',
  receiving:  'Receiving Party',
  triparty:   'Tripartite',
};

const ENTITY_INITIALS: Record<string, string> = {
  'Briskblue - India':                        'BB',
  'Briskblue - Singapore':                    'BB',
  'Stride Fund Advisors LLP - India':         'SFA',
  'Stride Ventures Limited - GCC':            'SVL',
  'Stride Ventures UK Advisors Limited - UK': 'SVU',
};

type KnownTemplate = { entity: string; name: string; category: Template['category']; is_syndication: boolean };

const KNOWN_TEMPLATES: KnownTemplate[] = [
  { entity: 'Briskblue - India', name: 'Tripartite NDA',                  category: 'triparty',   is_syndication: false },
  { entity: 'Briskblue - India', name: 'Receiving Party',                 category: 'receiving',  is_syndication: false },
  { entity: 'Briskblue - India', name: 'Receiving Party (Syndication)',   category: 'receiving',  is_syndication: true  },
  { entity: 'Briskblue - India', name: 'Mutual NDA',                      category: 'mutual',     is_syndication: false },
  { entity: 'Briskblue - India', name: 'Disclosing Party',                category: 'disclosing', is_syndication: false },
  { entity: 'Briskblue - India', name: 'Disclosing Party (Syndication)',  category: 'disclosing', is_syndication: true  },

  { entity: 'Briskblue - Singapore', name: 'Tripartite NDA',                 category: 'triparty',   is_syndication: false },
  { entity: 'Briskblue - Singapore', name: 'Receiving Party (Syndication)',  category: 'receiving',  is_syndication: true  },
  { entity: 'Briskblue - Singapore', name: 'Mutual NDA',                     category: 'mutual',     is_syndication: false },
  { entity: 'Briskblue - Singapore', name: 'Mutual NDA (Syndication)',        category: 'mutual',     is_syndication: true  },
  { entity: 'Briskblue - Singapore', name: 'Disclosing Party',               category: 'disclosing', is_syndication: false },
  { entity: 'Briskblue - Singapore', name: 'Disclosing Party (Syndication)', category: 'disclosing', is_syndication: true  },

  { entity: 'Stride Fund Advisors LLP - India', name: 'Tripartite NDA',                 category: 'triparty',   is_syndication: false },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Receiving Party',                category: 'receiving',  is_syndication: false },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Receiving Party (Syndication)',  category: 'receiving',  is_syndication: true  },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Mutual NDA',                     category: 'mutual',     is_syndication: false },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Mutual NDA (Syndication)',        category: 'mutual',     is_syndication: true  },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Disclosing Party',               category: 'disclosing', is_syndication: false },
  { entity: 'Stride Fund Advisors LLP - India', name: 'Disclosing Party (Syndication)', category: 'disclosing', is_syndication: true  },

  { entity: 'Stride Ventures Limited - GCC', name: 'Tripartite NDA',                 category: 'triparty',   is_syndication: false },
  { entity: 'Stride Ventures Limited - GCC', name: 'Receiving Party',                category: 'receiving',  is_syndication: false },
  { entity: 'Stride Ventures Limited - GCC', name: 'Receiving Party (Syndication)',  category: 'receiving',  is_syndication: true  },
  { entity: 'Stride Ventures Limited - GCC', name: 'Mutual NDA',                     category: 'mutual',     is_syndication: false },
  { entity: 'Stride Ventures Limited - GCC', name: 'Mutual NDA (Syndication)',        category: 'mutual',     is_syndication: true  },
  { entity: 'Stride Ventures Limited - GCC', name: 'Disclosing Party',               category: 'disclosing', is_syndication: false },
  { entity: 'Stride Ventures Limited - GCC', name: 'Disclosing Party (Syndication)', category: 'disclosing', is_syndication: true  },

  { entity: 'Stride Ventures UK Advisors Limited - UK', name: 'Receiving Party (Syndication)',  category: 'receiving',  is_syndication: true  },
  { entity: 'Stride Ventures UK Advisors Limited - UK', name: 'Receiving Party NDA',            category: 'receiving',  is_syndication: false },
  { entity: 'Stride Ventures UK Advisors Limited - UK', name: 'Mutual NDA',                     category: 'mutual',     is_syndication: false },
  { entity: 'Stride Ventures UK Advisors Limited - UK', name: 'Disclosing Party NDA',           category: 'disclosing', is_syndication: false },
];

const CATEGORY_COLOR: Record<string, string> = {
  disclosing: '#4F46E5',
  mutual:     '#0891B2',
  receiving:  '#059669',
  triparty:   '#D97706',
};

function TemplateCard({ name, category, is_syndication, downloadUrl, isPlaceholder }: {
  name: string;
  category: Template['category'];
  is_syndication: boolean;
  downloadUrl?: string | null;
  isPlaceholder?: boolean;
}) {
  const color = CATEGORY_COLOR[category ?? ''] ?? '#6B7280';
  const catLabel = CATEGORY_LABEL[category ?? ''] ?? category ?? '';

  return (
    <div
      className="relative flex flex-col justify-between rounded-2xl overflow-hidden"
      style={{
        background: isPlaceholder
          ? 'linear-gradient(145deg, #1a1f4a 0%, #111936 100%)'
          : 'linear-gradient(145deg, #1F2468 0%, #14234B 60%, #0D1733 100%)',
        minHeight: 148,
        padding: '16px 18px 14px',
        boxShadow: isPlaceholder
          ? '0 1px 4px rgba(14,20,50,0.10)'
          : '0 2px 8px rgba(14,20,50,0.18)',
        opacity: isPlaceholder ? 0.6 : 1,
      }}
    >
      {/* Watermark */}
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ fontSize: 72, color: '#fff', opacity: 0.05 }}
      >
        <HiOutlineDocumentText />
      </div>

      {/* Category badge */}
      <div className="flex items-center gap-2 mb-3">
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
          style={{ background: `${color}30`, color }}
        >
          {catLabel}{is_syndication && ' · Syndication'}
        </span>
      </div>

      {/* Name */}
      <p className="text-[13px] font-semibold leading-snug mb-4" style={{ color: '#fff' }}>
        {name}
      </p>

      {/* Action */}
      {downloadUrl ? (
        <div className="flex items-center gap-1.5">
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[11px] font-semibold rounded-lg px-3 py-1.5 transition-opacity hover:opacity-80"
            style={{ background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.85)' }}
          >
            <HiArrowTopRightOnSquare className="w-3.5 h-3.5" />
            View
          </a>
          <a
            href={downloadUrl}
            download
            title="Download"
            className="flex items-center px-2 py-1.5 rounded-lg transition-opacity hover:opacity-70"
            style={{ background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.5)' }}
          >
            <HiArrowDownTray className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : isPlaceholder ? (
        <span
          className="text-[10px] font-semibold uppercase tracking-wide"
          style={{ color: 'rgba(255,255,255,0.25)' }}
        >
          Pending upload
        </span>
      ) : (
        <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
          No file attached
        </span>
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div
      className="rounded-2xl animate-pulse"
      style={{ minHeight: 148, background: 'linear-gradient(145deg, #1a1f4a 0%, #111936 100%)', opacity: 0.35 }}
    />
  );
}

// ── Slug helpers ─────────────────────────────────────────────────────────────
function toSlug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ── Add Template Modal ────────────────────────────────────────────────────────
function AddTemplateModal({ onClose, onUploaded }: { onClose: () => void; onUploaded: () => void }) {
  const [entity, setEntity] = useState('');
  const [subtype, setSubtype] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const entityData = KNOWN_TEMPLATES.filter((t) => t.entity === entity);
  const subtypes = Array.from(new Set(entityData.map((t) => t.name)));
  const meta = entityData.find((t) => t.name === subtype);

  async function handleUpload() {
    if (!entity || !subtype || !file) { setError('Select entity, subtype and a DOC/DOCX file.'); return; }
    if (!['.doc', '.docx'].includes(file.name.toLowerCase().slice(file.name.lastIndexOf('.')))) { setError('Only DOC or DOCX files are accepted.'); return; }
    setUploading(true);
    setError(null);
    try {
      const slug = `${toSlug(entity)}-${toSlug(subtype)}`;

      // 1. Get presigned PUT URL
      const startRes = await fetch('/api/nda/templates/upload-start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, fileName: file.name }),
      });
      if (!startRes.ok) throw new Error('Could not start upload');
      const { response: { uploadUrl, key } } = await startRes.json();

      // 2. PUT file directly to S3
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
        body: file,
      });
      if (!putRes.ok) throw new Error('File upload failed');

      // 3. Register template in DB
      const regRes = await fetch('/api/nda/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: subtype,
          key,
          fundManagerEntity: entity,
          category: meta?.category ?? null,
          isSyndication: meta?.is_syndication ?? false,
          description: `${entity} — ${subtype}`,
        }),
      });
      if (!regRes.ok) throw new Error('Failed to register template');

      onUploaded();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(14,20,50,0.45)' }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl p-6 flex flex-col gap-5"
        style={{ background: '#fff', boxShadow: '0 8px 40px rgba(14,20,50,0.18)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold" style={{ color: '#14234B' }}>Upload Template</h2>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#F4F4FB]" style={{ color: '#6B6F86' }}>
            <HiOutlineXMark className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="text-[12px] px-3 py-2 rounded-lg" style={{ background: '#FEF2F2', color: '#B91C1C' }}>{error}</p>
        )}

        {/* Entity */}
        <div>
          <label className="block text-[11px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: '#4A4E66' }}>Fund Manager Entity</label>
          <select
            value={entity}
            onChange={(e) => { setEntity(e.target.value); setSubtype(''); }}
            className="w-full px-3 py-2 text-[13px] rounded-lg border border-[#E3E2F0] bg-white focus:border-[#4F46E5] focus:outline-none"
          >
            <option value="">Select entity</option>
            {Array.from(new Set(KNOWN_TEMPLATES.map((t) => t.entity))).map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
        </div>

        {/* Subtype */}
        <div>
          <label className="block text-[11px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: '#4A4E66' }}>Agreement Type</label>
          <select
            value={subtype}
            onChange={(e) => setSubtype(e.target.value)}
            disabled={!entity}
            className="w-full px-3 py-2 text-[13px] rounded-lg border border-[#E3E2F0] bg-white focus:border-[#4F46E5] focus:outline-none disabled:opacity-50"
          >
            <option value="">Select type</option>
            {subtypes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {/* File */}
        <div>
          <label className="block text-[11px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: '#4A4E66' }}>Document File (DOC / DOCX)</label>
          <label
            className="flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors hover:bg-[#F4F4FB]"
            style={{ borderColor: file ? '#4F46E5' : '#C7C5E0' }}
          >
            <HiOutlineArrowUpTray className="w-5 h-5 shrink-0" style={{ color: '#4F46E5' }} />
            <span className="text-[13px]" style={{ color: file ? '#14234B' : '#9A9DB5' }}>
              {file ? file.name : 'Click to select DOC / DOCX'}
            </span>
            <input
              type="file"
              accept=".doc,.docx"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-[13px] font-semibold border"
            style={{ borderColor: '#E3E2F0', color: '#4A4E66' }}
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={uploading || !entity || !subtype || !file}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold text-white disabled:opacity-50"
            style={{ background: '#4F46E5' }}
          >
            <HiOutlineArrowUpTray className="w-4 h-4" />
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  function loadTemplates() {
    setLoading(true);
    fetch('/api/nda/templates')
      .then((r) => r.json())
      .then((j) => setTemplates(j.response ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadTemplates();
  }, []);

  // Build a lookup from API templates: "entity::name" → Template
  const apiMap = new Map<string, Template>(
    templates.map((t) => [`${t.fund_manager_entity}::${t.name}`, t])
  );

  // Group known templates by entity, merging API data where available
  const knownByEntity = KNOWN_TEMPLATES.reduce<Map<string, KnownTemplate[]>>((map, t) => {
    if (!map.has(t.entity)) map.set(t.entity, []);
    map.get(t.entity)!.push(t);
    return map;
  }, new Map());

  const totalLoaded = templates.length;
  const totalKnown  = KNOWN_TEMPLATES.length;

  return (
    <div className="min-h-full px-8 py-7 max-w-[1200px] mx-auto" style={{ background: '#F4F4FB' }}>

      {/* Back */}
      <button
        onClick={() => router.push('/dashboard/nda')}
        className="flex items-center gap-1.5 text-[13px] font-medium mb-6 hover:text-[#14234B] transition-colors"
        style={{ color: '#6B6F86' }}
      >
        <HiArrowLeft className="w-4 h-4" />
        Agreements
      </button>

      {/* Header */}
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight" style={{ color: '#14234B' }}>
            Templates
          </h1>
          <p className="text-[13px] mt-1" style={{ color: '#9A9DB5' }}>
            {loading
              ? 'Loading…'
              : totalLoaded > 0
                ? `${totalLoaded} of ${totalKnown} templates uploaded across ${knownByEntity.size} entities`
                : `${totalKnown} templates across ${knownByEntity.size} entities — pending upload`}
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-2.5 text-[13px] font-semibold transition-all hover:bg-white"
          style={{ borderColor: '#C7C5E0', color: '#4F46E5' }}
        >
          <HiOutlinePlus className="w-4 h-4" />
          Add Template
        </button>
      </div>

      {/* Sections */}
      <div className="flex flex-col gap-10">
        {Array.from(knownByEntity.entries()).map(([entity, items]) => {
          const initials = ENTITY_INITIALS[entity] ?? 'SV';
          const uploadedCount = items.filter(
            (t) => apiMap.has(`${entity}::${t.name}`)
          ).length;

          return (
            <section key={entity}>
              {/* Section header */}
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center font-bold text-[9px] shrink-0"
                  style={{ background: '#14234B', color: '#fff', letterSpacing: '0.08em' }}
                >
                  {initials}
                </div>
                <h2 className="text-[14px] font-bold tracking-tight" style={{ color: '#14234B' }}>
                  {entity}
                </h2>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: '#E8E8F5', color: '#4F46E5' }}
                >
                  {loading ? '…' : `${uploadedCount} / ${items.length}`}
                </span>
                <div className="flex-1 h-px" style={{ background: '#E3E2F0' }} />
              </div>

              {/* Cards */}
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
                {loading
                  ? items.map((_, i) => <SkeletonCard key={i} />)
                  : items.map((t) => {
                      const apiTemplate = apiMap.get(`${entity}::${t.name}`);
                      return (
                        <TemplateCard
                          key={t.name}
                          name={t.name}
                          category={t.category}
                          is_syndication={t.is_syndication}
                          downloadUrl={apiTemplate?.download_url}
                          isPlaceholder={!apiTemplate}
                        />
                      );
                    })}
              </div>
            </section>
          );
        })}
      </div>

      {showAddModal && (
        <AddTemplateModal
          onClose={() => setShowAddModal(false)}
          onUploaded={() => { loadTemplates(); }}
        />
      )}
    </div>
  );
}
