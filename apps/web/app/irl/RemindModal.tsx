'use client';

import { useState } from 'react';
import { HiOutlineXMark, HiOutlineBell } from 'react-icons/hi2';

interface Recipient { email: string; name: string | null; type: string; }
interface DocItem { id: string; doc_name: string; }

interface Props {
  document: DocItem;
  recipients: Recipient[];
  onClose: () => void;
  onSent: () => void;
}

export function RemindModal({ document, recipients, onClose, onSent }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayList = recipients.filter((r) => r.type === 'to').length > 0
    ? recipients.filter((r) => r.type === 'to')
    : recipients;

  const handleConfirm = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/irl/documents/bulk-remind', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ document_ids: [document.id] }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      onSent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send reminder.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[420px] p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF4E0] flex items-center justify-center shrink-0">
              <HiOutlineBell className="w-5 h-5 text-[#B57415]" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#111827]">Send Reminder</h3>
              <p className="text-[12px] text-[#6B7280] mt-0.5">Notify borrower to upload the document</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB] shrink-0">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        <div className="px-1 mb-5 flex flex-col gap-3">
          <p className="text-[13px] text-[#374151]">
            A reminder will be sent for:{' '}
            <span className="font-semibold text-[#111827]">{document.doc_name}</span>
          </p>
          {displayList.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
                Recipient{displayList.length > 1 ? 's' : ''}
              </p>
              {displayList.map((r) => (
                <div key={r.email} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FAFBFC] border border-[#E5E7EB]">
                  <span className="flex-1 text-[13px] text-[#111827] truncate">{r.email}</span>
                  {r.type === 'cc' && <span className="text-[10px] font-semibold text-[#9CA3AF] uppercase">CC</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-[#B57415] bg-[#FFF4E0] px-3 py-2 rounded-lg">
              No recipients found. Send an IRL link first.
            </p>
          )}
        </div>

        {error && <p className="mb-3 text-[12px] text-[#C0392B]">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} disabled={loading}
            className="flex-1 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB] disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleConfirm} disabled={loading || displayList.length === 0}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-[#E69A2C] rounded-md hover:bg-[#C77F18] disabled:opacity-50 disabled:cursor-not-allowed">
            <HiOutlineBell className="w-4 h-4" />
            {loading ? 'Sending…' : 'Send Reminder'}
          </button>
        </div>
      </div>
    </div>
  );
}
