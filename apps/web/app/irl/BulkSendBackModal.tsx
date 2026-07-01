'use client';

import { useState } from 'react';
import { HiOutlineXMark, HiOutlineArrowUturnLeft } from 'react-icons/hi2';

interface DocItem { id: string; doc_name: string; }

interface Props {
  docs: DocItem[];
  onClose: () => void;
  onDone: (updatedIds: string[]) => void;
}

export function BulkSendBackModal({ docs, onClose, onDone }: Props) {
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    if (!note.trim()) return;
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/irl/documents/bulk-send-back', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ document_ids: docs.map((d) => d.id), remark: note.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      onDone(docs.map((d) => d.id));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send back.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[460px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[17px] font-bold text-[#111827]">Send Back {docs.length} Document{docs.length > 1 ? 's' : ''}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB]">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 flex flex-col gap-1.5 max-h-[160px] overflow-y-auto">
          {docs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FFF8EA] border border-[#F2D89A]">
              <HiOutlineArrowUturnLeft className="w-3.5 h-3.5 text-[#B57415] shrink-0" />
              <span className="text-[13px] text-[#111827] truncate">{d.doc_name}</span>
            </div>
          ))}
        </div>

        <div className="mb-5">
          <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
            What needs to be changed? <span className="text-[#C0392B]">*</span>
          </label>
          <textarea
            value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Please reupload with the latest figures…"
            rows={3}
            className="w-full px-3 py-2.5 text-[13px] border border-[#E5E7EB] rounded-md focus:outline-none focus:border-[#4F46E5] resize-none"
          />
        </div>

        {error && <p className="mb-3 text-[12px] text-[#C0392B]">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} disabled={loading}
            className="flex-1 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB] disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleSend} disabled={!note.trim() || loading}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-semibold text-white bg-[#E69A2C] rounded-md hover:bg-[#C77F18] disabled:opacity-50 disabled:cursor-not-allowed">
            <HiOutlineArrowUturnLeft className="w-4 h-4" />
            {loading ? 'Sending…' : `Send Back (${docs.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
