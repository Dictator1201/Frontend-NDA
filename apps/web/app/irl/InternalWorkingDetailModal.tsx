'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuX,
  LuUpload,
  LuDownload,
  LuEye,
  LuFileText,
  LuLock,
  LuHistory,
  LuShield,
  LuAward,
  LuFileCheck2,
  LuCircleCheckBig,
} from 'react-icons/lu';
import { EXT_MIME, MAX_UPLOAD_BYTES as MAX_SIZE, ACCEPTED_UPLOAD_EXTENSIONS as ACCEPTED } from '@arth/shared';

interface Version {
  id: string;
  version_number: number;
  file_name: string;
  content_type: string;
  comment: string;
  uploaded_by_id: string;
  uploaded_at: string;
  download_count: number;
}

interface Detail {
  document_id: string;
  doc_name: string;
  original_file_name: string | null;
  has_original: boolean;
  original_download_count: number;
  internal_working_document_id: string | null;
  finalized_at: string | null;
  finalized_by_id: string | null;
  final_version_id: string | null;
  versions: Version[];
}

interface Props {
  documentId: string;
  docName: string;
  onChanged: () => void; // refresh the parent list after upload/finalize
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// Inline (accordion) detail — rendered inside an expanded document card.
export function InternalWorkingDetail({ documentId, docName, onChanged }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [comment, setComment] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Upload lifecycle: idle → uploading → scanning → clean → (submit) → idle.
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'scanning' | 'clean' | 'submitting'>('idle');
  const [uploadId, setUploadId] = useState<string | null>(null);
  const pollRef = useRef(false); // false cancels any in-flight scan poll

  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/irl/internal-working/${documentId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setDetail(json.response ?? null);
    } catch {
      setError('Failed to load version history.');
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => { load(); }, [load]);

  const finalized = !!detail?.finalized_at;
  const finalVersion = detail?.versions.find((v) => v.id === detail.final_version_id) ?? null;

  const openOriginal = async (mode: 'preview' | 'download') => {
    setBusy(`original:${mode}`);
    try {
      const res = await fetch(`/api/irl/internal-working/${documentId}/original/signed-url?mode=${mode}`);
      if (!res.ok) return;
      const { response } = await res.json();
      await deliver(response.url, response.file_name, mode);
      if (mode === 'download') load();
    } finally { setBusy(null); }
  };

  const openVersion = async (v: Version, mode: 'preview' | 'download') => {
    setBusy(`${v.id}:${mode}`);
    try {
      const res = await fetch(`/api/irl/internal-working/versions/${v.id}/signed-url?mode=${mode}`);
      if (!res.ok) return;
      const { response } = await res.json();
      await deliver(response.url, response.file_name, mode);
      if (mode === 'download') load();
    } finally { setBusy(null); }
  };

  const deliver = async (url: string, fileName: string | null, mode: 'preview' | 'download') => {
    if (mode === 'preview') { window.open(url, '_blank'); return; }
    const fileRes = await fetch(url);
    const blob = await fileRes.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = fileName ?? docName;
    a.click();
    URL.revokeObjectURL(objectUrl);
  };

  const pickFile = (f: File) => {
    setUploadError(null);
    const s3Name = f.name.trim().replace(/ +/g, '_');
    if (!s3Name || !/^[A-Za-z0-9_.\-]+$/.test(s3Name)) {
      setUploadError('File name can only contain letters, numbers, spaces, hyphens, underscores, and dots. Please rename and retry.');
      return;
    }
    if (f.size > MAX_SIZE) { setUploadError(`File too large — maximum 50 MB (this is ${fmtSize(f.size)}).`); return; }
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const allowed = EXT_MIME[ext];
    if (!allowed || !allowed.includes(f.type)) {
      setUploadError(`File type mismatch — extension .${ext} does not match file content.`);
      return;
    }
    setFile(f);
  };

  const s3SafeName = (f: File) => f.name.trim().replace(/ +/g, '_');

  // Cancel any in-flight scan poll and clear the staged upload.
  const resetUpload = () => {
    pollRef.current = false;
    setFile(null);
    setUploadId(null);
    setPhase('idle');
    setUploadError(null);
  };

  // Stop polling if the modal unmounts mid-scan.
  useEffect(() => () => { pollRef.current = false; }, []);

  // Poll the GuardDuty scan result until the file is clean / rejected / unscannable.
  const pollScanStatus = async (uid: string) => {
    pollRef.current = true;
    const startedAt = Date.now();
    const TIMEOUT_MS = 5 * 60 * 1000;
    while (pollRef.current) {
      await new Promise((r) => setTimeout(r, 3000));
      if (!pollRef.current) return;
      if (Date.now() - startedAt > TIMEOUT_MS) {
        setUploadError('Scanning is taking longer than expected. Please try uploading again.');
        resetUpload();
        return;
      }
      try {
        const res = await fetch(`/api/irl/internal-working/${documentId}/upload/scan-status?upload_id=${uid}`);
        if (!res.ok) continue;
        const status = (await res.json()).response?.status as 'pending' | 'clean' | 'infected' | 'unscannable';
        if (status === 'clean') { setPhase('clean'); return; }
        if (status === 'infected') {
          setUploadError('A threat was detected in this file — it was rejected. Please upload a clean file.');
          resetUpload();
          return;
        }
        if (status === 'unscannable') {
          setUploadError('This file could not be scanned (unsupported type or too large). Please upload a different file.');
          resetUpload();
          return;
        }
        // 'pending' → keep polling
      } catch { /* transient network error — keep polling */ }
    }
  };

  // Step 1: upload to the quarantine bucket, then poll until the scan completes.
  const handleUploadAndScan = async () => {
    if (!file) return;
    if (!comment.trim()) { setUploadError('A comment is required to describe what changed.'); return; }
    setPhase('uploading'); setUploadError(null);
    try {
      const s3FileName = s3SafeName(file);
      const startRes = await fetch(`/api/irl/internal-working/${documentId}/upload/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_name: s3FileName, content_type: file.type, file_size: file.size }),
      });
      if (!startRes.ok) {
        const d = await startRes.json().catch(() => null);
        throw new Error(humanError(d?.error) ?? `HTTP ${startRes.status}`);
      }
      const { response: { upload_url, upload_id } } = await startRes.json();

      const s3Res = await fetch(upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!s3Res.ok) throw new Error('S3 upload failed');

      setUploadId(upload_id);
      setPhase('scanning');
      pollScanStatus(upload_id);
    } catch (e: unknown) {
      setUploadError(e instanceof Error ? e.message : 'Upload failed. Please try again.');
      setPhase('idle');
    }
  };

  // Step 2: once the scan passes, Submit promotes the file to the permanent store.
  const handleSubmit = async () => {
    if (!file || !uploadId) return;
    setPhase('submitting'); setUploadError(null);
    try {
      const res = await fetch(`/api/irl/internal-working/${documentId}/upload/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          upload_id: uploadId,
          file_name: s3SafeName(file),
          content_type: file.type,
          comment: comment.trim(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(humanError(d?.error) ?? `HTTP ${res.status}`);
      }
      setFile(null); setComment(''); setUploadId(null); setPhase('idle');
      await load();
      onChanged();
    } catch (e: unknown) {
      setUploadError(e instanceof Error ? e.message : 'Submit failed. Please try again.');
      setPhase('clean'); // stay on the clean state so the user can retry Submit
    }
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      const res = await fetch(`/api/irl/internal-working/${documentId}/finalize`, { method: 'POST' });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setUploadError(humanError(d?.error) ?? `HTTP ${res.status}`);
        return;
      }
      setConfirmFinalize(false);
      await load();
      onChanged();
    } finally {
      setFinalizing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6 text-[#A29D8E] text-[12px]">
        <div className="w-4 h-4 border-2 border-[#3B45A0] border-t-transparent rounded-full animate-spin mr-2" />
        Loading…
      </div>
    );
  }
  if (error) return <p className="text-[12px] text-[#C0392B] py-2">{error}</p>;
  if (!detail) return null;

  return (
    <div className="space-y-3">
      {/* Finalized banner (compact) */}
      {finalized && (
        <div className="relative overflow-hidden bg-gradient-to-br from-[#3B45A0] to-[#292F80] rounded-2xl p-3.5 text-white">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center gap-3 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0 ring-1 ring-white/30">
              <LuAward className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-[160px]">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-bold uppercase tracking-widest ring-1 ring-white/30">
                  <LuShield className="w-2.5 h-2.5" /> Final
                </span>
                {finalVersion && <span className="text-[9px] font-bold uppercase tracking-widest text-white/80 font-mono">v{finalVersion.version_number}</span>}
              </div>
              <p className="text-[12px] text-white/90 mt-1 leading-snug">
                Uploads frozen — latest version locked as final. History stays visible.
                {detail.finalized_at && <span className="font-mono text-white/75"> · {fmtDateTime(detail.finalized_at)}</span>}
              </p>
            </div>
            {finalVersion && (
              <button
                onClick={() => openVersion(finalVersion, 'download')}
                disabled={busy === `${finalVersion.id}:download`}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white text-[#1F2468] text-[11px] font-bold shadow hover:-translate-y-0.5 transition-all shrink-0 disabled:opacity-60"
              >
                <LuDownload className="w-3 h-3" /> Final
              </button>
            )}
          </div>
        </div>
      )}

      {/* Original */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#1F2468] mb-1.5">Original (approved)</p>
        <div className="flex items-center gap-2.5 bg-white rounded-lg border border-[#E9E6DD] px-3 py-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#3B45A0] to-[#292F80] text-white flex items-center justify-center shrink-0">
            <LuCircleCheckBig className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-bold text-[#1F1D17] truncate">{detail.original_file_name ?? detail.doc_name}</p>
            <p className="text-[10px] text-[#A29D8E] font-mono">Source · {detail.original_download_count} download{detail.original_download_count === 1 ? '' : 's'}</p>
          </div>
          {detail.has_original ? (
            <div className="flex items-center gap-1 shrink-0">
              <GhostBtn label="View" icon={<LuEye className="w-3 h-3" />} busy={busy === 'original:preview'} onClick={() => openOriginal('preview')} />
              <GhostBtn label="Download" icon={<LuDownload className="w-3 h-3" />} busy={busy === 'original:download'} onClick={() => openOriginal('download')} />
            </div>
          ) : (
            <span className="text-[10px] text-[#A29D8E] shrink-0">No file</span>
          )}
        </div>
      </div>

      {/* Version history */}
      <div>
        <div className="flex items-center gap-1.5 mb-1.5">
          <LuHistory className="w-3.5 h-3.5 text-[#3B45A0]" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#766F5D]">Version history</p>
          <span className="text-[9px] text-[#A29D8E] font-mono ml-auto">{detail.versions.length} uploaded</span>
        </div>

        {detail.versions.length === 0 ? (
          <p className="text-[11px] text-[#A29D8E] bg-white border border-[#E9E6DD] rounded-lg px-3 py-2.5">
            No versions yet — download the original, edit it, and upload below.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {detail.versions.map((v) => {
              const isFinal = finalized && detail.final_version_id === v.id;
              const isLatest = v.version_number === detail.versions[0].version_number;
              return (
                <li key={v.id} className="flex items-start gap-2.5 bg-white rounded-lg border border-[#E9E6DD] px-3 py-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#3B45A0] to-[#292F80] text-white flex items-center justify-center shrink-0 text-[11px] font-bold">
                    v{v.version_number}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[12px] font-bold text-[#1F1D17] truncate">{v.file_name}</p>
                      {isFinal ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-bold bg-[#EDEDF7] text-[#1F2468] border-[#D5D6EF]">
                          <LuShield className="w-2.5 h-2.5" /> Final
                        </span>
                      ) : isLatest && !finalized ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full border text-[9px] font-bold bg-[#EDEDF7] text-[#1F2468] border-[#D5D6EF]">Latest</span>
                      ) : null}
                    </div>
                    <p className="text-[10px] text-[#A29D8E] font-mono truncate">{fmtDateTime(v.uploaded_at)} · {v.download_count} dl</p>
                    <p className="text-[11px] text-[#4F4A3D] mt-1 leading-snug bg-[#FBFAF7] rounded px-2 py-1 border border-[#F5F3EE] whitespace-pre-wrap break-words">{v.comment}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <GhostBtn label="View" icon={<LuEye className="w-3 h-3" />} busy={busy === `${v.id}:preview`} onClick={() => openVersion(v, 'preview')} />
                    <GhostBtn label="Download" icon={<LuDownload className="w-3 h-3" />} busy={busy === `${v.id}:download`} onClick={() => openVersion(v, 'download')} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Upload (hidden once finalized) */}
      {!finalized && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#1F2468] mb-1.5">Upload a new version</p>
          {!file ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-lg border-2 border-dashed border-[#D4CFC0] hover:border-[#ADAFD8] hover:bg-white cursor-pointer transition-colors"
            >
              <LuUpload className="w-4 h-4 text-[#3B45A0]" />
              <span className="text-[12px] font-semibold text-[#1F1D17]">Choose a file</span>
              <span className="text-[10px] text-[#A29D8E]">· max 50 MB</span>
              <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); }} />
            </div>
          ) : (
            <div className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg border border-[#E9E6DD] bg-white">
              <div className="w-7 h-7 rounded-lg bg-[#EDEDF7] flex items-center justify-center shrink-0">
                <LuFileText className="w-3.5 h-3.5 text-[#3B45A0]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-[#1F1D17] truncate">{file.name}</p>
                <p className="text-[10px] text-[#A29D8E]">{fmtSize(file.size)}</p>
              </div>
              <button
                onClick={resetUpload}
                disabled={phase === 'uploading' || phase === 'submitting'}
                className="shrink-0 w-6 h-6 flex items-center justify-center text-[#A29D8E] hover:text-[#C0392B] rounded disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <LuX className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Comment * — describe what changed…"
            rows={2}
            disabled={phase === 'uploading' || phase === 'scanning' || phase === 'submitting'}
            className="w-full mt-2 px-2.5 py-1.5 text-[12px] rounded-lg border border-[#E9E6DD] focus:outline-none focus:ring-2 focus:ring-[#EDEDF7] focus:border-[#ADAFD8] resize-y placeholder:text-[#A29D8E] disabled:bg-[#F5F3EE] disabled:text-[#A29D8E]"
          />

          {uploadError && <p className="mt-1.5 text-[11px] text-[#C0392B]">{uploadError}</p>}

          {/* Scan-gated upload: Upload & scan → (scanning…) → Submit when clean. */}
          {phase === 'clean' ? (
            <>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#1F8B4C]">
                <LuFileCheck2 className="w-3.5 h-3.5" /> Scan passed — no threats found.
              </p>
              <button
                disabled={!comment.trim()}
                onClick={handleSubmit}
                className="mt-1.5 w-full flex items-center justify-center gap-1.5 py-2 text-[12px] font-bold text-white bg-[#1F8B4C] rounded-lg hover:bg-[#187A41] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <LuUpload className="w-3.5 h-3.5" /> Submit version
              </button>
            </>
          ) : phase === 'scanning' ? (
            <div className="mt-2 w-full flex items-center justify-center gap-2 py-2 text-[12px] font-semibold text-[#1F2468] bg-[#EDEDF7] rounded-lg">
              <div className="w-3.5 h-3.5 border-2 border-[#3B45A0] border-t-transparent rounded-full animate-spin" />
              Scanning for threats…
            </div>
          ) : (
            <button
              disabled={!file || !comment.trim() || phase === 'uploading' || phase === 'submitting'}
              onClick={handleUploadAndScan}
              className="mt-2 w-full flex items-center justify-center gap-1.5 py-2 text-[12px] font-bold text-white bg-[#3B45A0] rounded-lg hover:bg-[#292F80] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <LuUpload className="w-3.5 h-3.5" />
              {phase === 'uploading' ? 'Uploading…' : phase === 'submitting' ? 'Submitting…' : 'Upload & scan'}
            </button>
          )}
        </div>
      )}

      {/* Finalize */}
      {!finalized && (
        <div className="pt-1">
          {!confirmFinalize ? (
            <button
              onClick={() => setConfirmFinalize(true)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-[12px] font-bold text-[#1F2468] bg-[#EDEDF7] border border-[#D5D6EF] rounded-lg hover:bg-[#D5D6EF]/60 transition-colors"
            >
              <LuLock className="w-3.5 h-3.5" /> Finalize document
            </button>
          ) : (
            <div className="flex flex-col gap-2 bg-white border border-[#D5D6EF] rounded-lg p-2.5">
              <p className="text-[11px] text-[#4F4A3D] flex items-start gap-1.5">
                <LuFileCheck2 className="w-3.5 h-3.5 text-[#1F2468] shrink-0 mt-0.5" />
                <span>Freezes uploads permanently. Latest version becomes final. <strong>Cannot be undone.</strong></span>
              </p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmFinalize(false)} disabled={finalizing}
                  className="flex-1 py-1.5 text-[12px] font-semibold text-[#322F26] border border-[#E9E6DD] rounded-lg hover:bg-[#FBFAF7]">
                  Cancel
                </button>
                <button onClick={handleFinalize} disabled={finalizing}
                  className="flex-1 py-1.5 text-[12px] font-bold text-white bg-[#3B45A0] rounded-lg hover:bg-[#292F80] disabled:opacity-50">
                  {finalizing ? 'Finalizing…' : 'Yes, finalize'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GhostBtn({ label, icon, onClick, busy }: { label: string; icon: React.ReactNode; onClick: () => void; busy: boolean }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      disabled={busy}
      title={label}
      className="flex items-center gap-1 px-2 py-1 rounded-md border border-[#E9E6DD] text-[11px] font-semibold text-[#4F4A3D] hover:bg-[#FBFAF7] hover:border-[#ADAFD8] hover:text-[#1F2468] transition-all shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function humanError(code: string | undefined): string | null {
  switch (code) {
    case 'document_finalized': return 'This document has been finalized — uploads are frozen.';
    case 'already_finalized': return 'This document is already finalized.';
    case 'document_not_approved': return 'This document is no longer approved.';
    case 'version_conflict': return 'Another upload just happened — please try again.';
    case 'file_infected': return 'A threat was detected in this file — it was rejected.';
    case 'file_unscannable': return 'This file could not be scanned — please upload a different file.';
    case 'scan_pending': return 'The scan is still running — please wait a moment and try again.';
    default: return null;
  }
}
