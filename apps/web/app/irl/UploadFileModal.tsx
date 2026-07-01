'use client';

import { useRef, useState } from 'react';
import { HiOutlineXMark, HiOutlineArrowUpTray, HiOutlineDocumentText, HiOutlineXCircle } from 'react-icons/hi2';
import { EXT_MIME, MAX_UPLOAD_BYTES as MAX_SIZE, ACCEPTED_UPLOAD_EXTENSIONS as ACCEPTED } from '@arth/shared';

interface DocItem { id: string; doc_name: string; file_name: string | null; }

interface Props {
  document: DocItem;
  onClose: () => void;
  onUploaded: () => void;
}

function fmt(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadFileModal({ document, onClose, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickFile = (f: File) => {
    setError(null);
    const s3Name = f.name.trim().replace(/ +/g, '_');
    if (!s3Name || !/^[A-Za-z0-9_.\-]+$/.test(s3Name)) {
      setError('File name can only contain letters, numbers, spaces, hyphens, underscores, and dots. Please rename the file and try again.');
      return;
    }
    if (f.size > MAX_SIZE) { setError(`File too large — maximum 50 MB (this is ${fmt(f.size)}).`); return; }
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const allowed = EXT_MIME[ext];
    if (!allowed || !allowed.includes(f.type)) {
      setError(`File type mismatch — extension .${ext} does not match file content.`);
      return;
    }
    setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true); setError(null);
    try {
      const displayName = file.name.trim();
      const s3FileName = displayName.replace(/ +/g, '_');

      // Step 1: get presigned URL
      const startRes = await fetch(`/api/irl/documents/${document.id}/upload/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_name: s3FileName, content_type: file.type, file_size: file.size }),
      });
      if (!startRes.ok) {
        const d = await startRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${startRes.status}`);
      }
      const { response: { upload_url } } = await startRes.json();

      // Step 2: PUT directly to S3
      const s3Res = await fetch(upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!s3Res.ok) throw new Error('S3 upload failed');

      // Step 3: confirm — pass original displayName so DB stores the readable filename
      const confirmRes = await fetch(`/api/irl/documents/${document.id}/upload/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_name: displayName }),
      });
      if (!confirmRes.ok) {
        const d = await confirmRes.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${confirmRes.status}`);
      }
      onUploaded();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[460px] p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-[17px] font-bold text-[#111827]">Upload File</h3>
            <p className="text-[12px] text-[#6B7280] mt-0.5 max-w-[340px] truncate">{document.doc_name}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB] shrink-0">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {!file ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) pickFile(f); }}
            onClick={() => inputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-3 w-full h-[180px] rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
              dragging ? 'border-[#4F46E5] bg-[#EEF2FF]' : 'border-[#D1D5DB] hover:border-[#4F46E5] hover:bg-[#FAFBFC]'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-[#EEF2FF] flex items-center justify-center">
              <HiOutlineArrowUpTray className="w-6 h-6 text-[#4F46E5]" />
            </div>
            <div className="text-center">
              <p className="text-[13px] font-semibold text-[#111827]">Click to browse or drag & drop</p>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5">PDF, Word, Excel, PowerPoint, CSV, Images</p>
            </div>
            <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); }} />
          </div>
        ) : (
          <div className="flex items-center gap-3 w-full px-4 py-3.5 rounded-xl border border-[#E5E7EB] bg-[#FAFBFC]">
            <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] flex items-center justify-center shrink-0">
              <HiOutlineDocumentText className="w-5 h-5 text-[#4F46E5]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-[#111827] truncate">{file.name}</p>
              <p className="text-[11px] text-[#9CA3AF]">{fmt(file.size)}</p>
            </div>
            <button onClick={() => { setFile(null); setError(null); }}
              className="shrink-0 w-7 h-7 flex items-center justify-center text-[#9CA3AF] hover:text-[#C0392B] rounded-md">
              <HiOutlineXCircle className="w-5 h-5" />
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-[12px] text-[#C0392B]">{error}</p>}

        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB]">
            Cancel
          </button>
          <button disabled={!file || uploading} onClick={handleUpload}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-[#4F46E5] rounded-md hover:bg-[#4338CA] disabled:opacity-50 disabled:cursor-not-allowed">
            <HiOutlineArrowUpTray className="w-4 h-4" />
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}
