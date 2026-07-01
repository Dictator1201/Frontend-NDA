'use client';

import { useState } from 'react';
import { HiOutlineXMark, HiOutlineCheckCircle } from 'react-icons/hi2';

interface DocItem { id: string; doc_name: string; file_name: string | null; }

interface Props {
  document: DocItem;
  onClose: () => void;
  onApproved: (documentId: string) => void;
}

export function ApproveConfirmModal({ document, onClose, onApproved }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApprove = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`/api/irl/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      onApproved(document.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to approve.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[420px] p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#D1FAE5] flex items-center justify-center shrink-0">
              <HiOutlineCheckCircle className="w-5 h-5 text-[#065F46]" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#111827]">Approve Document</h3>
              <p className="text-[12px] text-[#6B7280] mt-0.5">This action cannot be undone</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB] shrink-0">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        <div className="px-1 mb-5">
          <p className="text-[13px] text-[#374151]">
            You are approving:{' '}
            <span className="font-semibold text-[#111827]">{document.doc_name}</span>
          </p>
          {document.file_name && (
            <p className="text-[12px] text-[#9CA3AF] mt-1">{document.file_name}</p>
          )}
        </div>

        {error && <p className="mb-3 text-[12px] text-[#C0392B]">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} disabled={loading}
            className="flex-1 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB] disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleApprove} disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-[#059669] rounded-md hover:bg-[#047857] disabled:opacity-50">
            <HiOutlineCheckCircle className="w-4 h-4" />
            {loading ? 'Approving…' : 'Approve'}
          </button>
        </div>
      </div>
    </div>
  );
}
