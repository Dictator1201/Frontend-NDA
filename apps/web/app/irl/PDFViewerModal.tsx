'use client';

import { useEffect, useState } from 'react';
import { HiOutlineXMark, HiOutlineArrowTopRightOnSquare } from 'react-icons/hi2';

interface Props {
  documentId: string;
  docName: string;
  onClose: () => void;
}

function isNativelyPreviewable(fileName: string | null): boolean {
  if (!fileName) return true;
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext);
}

export function PDFViewerModal({ documentId, docName, onClose }: Props) {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true); setError(null);
      try {
        const res = await fetch(`/api/irl/documents/${documentId}/signed-url`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setFileUrl(data.response?.url ?? null);
        setFileName(data.response?.file_name ?? null);
      } catch {
        setError('Failed to load document. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [documentId]);

  const useGoogleViewer = fileUrl && !isNativelyPreviewable(fileName);
  const iframeSrc = useGoogleViewer
    ? `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`
    : fileUrl ?? undefined;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E7EB] shrink-0">
          <span className="text-[15px] font-bold text-[#111827] truncate">{docName}</span>
          <div className="flex items-center gap-2 shrink-0">
            {fileUrl && (
              <a href={fileUrl} target="_blank" rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#4F46E5] border border-[#4F46E5] rounded-md hover:bg-[#EEF2FF]">
                <HiOutlineArrowTopRightOnSquare className="w-4 h-4" />
                Open in new tab
              </a>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB]">
              <HiOutlineXMark className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-[#F9FAFB] overflow-hidden">
          {loading && <div className="h-full flex items-center justify-center text-[13px] text-[#9CA3AF]">Loading document…</div>}
          {error && <div className="h-full flex items-center justify-center text-[13px] text-[#C0392B]">{error}</div>}
          {iframeSrc && !loading && <iframe src={iframeSrc} title={docName} className="w-full h-full border-0" />}
        </div>
      </div>
    </div>
  );
}
