'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HiOutlineXMark, HiOutlinePlus, HiOutlineTrash, HiOutlineDocumentText } from 'react-icons/hi2';

interface TemplateItem {
  id: string;
  doc_name: string;
  description: string | null;
}

interface SelectedTemplate {
  required: boolean;
}

interface CustomDoc {
  doc_name: string;
  description: string;
  required: boolean;
}

interface Props {
  facilityId: string;
  lakeId: string;
  onClose: () => void;
  onSuccess: () => void;
  prefetchedTemplates?: TemplateItem[];
  prefetchedTemplatesLoading?: boolean;
  existingDocNames?: string[];
}

export function AddDocumentsModal(props: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;
  return createPortal(<ModalContent {...props} />, document.body);
}

function ModalContent({
  facilityId,
  lakeId,
  onClose,
  onSuccess,
  prefetchedTemplates,
  prefetchedTemplatesLoading,
  existingDocNames,
}: Props) {
  const existingSet = new Set(existingDocNames ?? []);
  const [templates, setTemplates] = useState<TemplateItem[]>(prefetchedTemplates ?? []);
  const [loading, setLoading] = useState(prefetchedTemplates ? false : true);
  const [selectedMap, setSelectedMap] = useState<Map<string, SelectedTemplate>>(new Map());
  const [customName, setCustomName] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customRequired, setCustomRequired] = useState(true);
  const [customList, setCustomList] = useState<CustomDoc[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lock body scroll while modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (prefetchedTemplates) {
      setTemplates(prefetchedTemplates);
      setLoading(prefetchedTemplatesLoading ?? false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/irl/${facilityId}/lakes/${lakeId}/templates`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();
        if (!cancelled) setTemplates(raw?.response ?? []);
      } catch {
        if (!cancelled) setTemplates([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facilityId, lakeId, prefetchedTemplates, prefetchedTemplatesLoading]);

  const toggleTemplate = (id: string) => {
    setSelectedMap(prev => {
      const next = new Map(prev);
      next.has(id) ? next.delete(id) : next.set(id, { required: true });
      return next;
    });
  };

  const toggleRequired = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedMap(prev => {
      const next = new Map(prev);
      const entry = next.get(id);
      if (entry) next.set(id, { required: !entry.required });
      return next;
    });
  };

  const selectableTemplates = templates.filter(t => !existingSet.has(t.doc_name));
  const allSelected = selectableTemplates.length > 0 && selectedMap.size === selectableTemplates.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedMap(new Map());
    } else {
      const next = new Map<string, SelectedTemplate>();
      selectableTemplates.forEach(t => next.set(t.id, { required: true }));
      setSelectedMap(next);
    }
  };

  const addCustomDoc = () => {
    const name = customName.trim();
    if (!name) return;
    setCustomList(prev => [...prev, { doc_name: name, description: customDesc.trim(), required: customRequired }]);
    setCustomName('');
    setCustomDesc('');
    setCustomRequired(true);
  };

  const removeCustom = (idx: number) => setCustomList(prev => prev.filter((_, i) => i !== idx));

  const totalToAdd = selectedMap.size + customList.length;

  const handleAdd = async () => {
    if (totalToAdd === 0) return;
    setAdding(true);
    setError(null);
    try {
      const templateItems = Array.from(selectedMap.entries()).map(([id, { required }]) => ({ id, required }));
      const res = await fetch(`/api/irl/${facilityId}/lakes/${lakeId}/documents`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ template_items: templateItems, custom_docs: customList }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.detail ?? d?.error ?? `HTTP ${res.status}`);
      }
      onSuccess();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to add documents.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        zIndex: 99999,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 32px 80px rgba(0,0,0,0.22)',
          width: '100%',
          maxWidth: '860px',
          height: '620px',
          maxHeight: 'calc(100vh - 40px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >

        {/* ── HEADER ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 24px', borderBottom: '1px solid #EAEBF0',
          flexShrink: 0,
        }}>
          <div>
            <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#111827' }}>Add Documents</p>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#9CA3AF' }}>Pick from the IRL template or add a custom document</p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: '32px', height: '32px', borderRadius: '8px',
              border: 'none', background: 'transparent', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#9CA3AF', flexShrink: 0,
            }}
          >
            <HiOutlineXMark style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        {/* ── BODY: two columns ── */}
        <div style={{ display: 'flex', flex: '1 1 0', overflow: 'hidden', minHeight: 0 }}>

          {/* LEFT — template list */}
          <div style={{
            width: '50%', display: 'flex', flexDirection: 'column',
            borderRight: '1px solid #EAEBF0', overflow: 'hidden',
          }}>
            {/* col sub-header */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 20px', borderBottom: '1px solid #EAEBF0', flexShrink: 0,
            }}>
              <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF' }}>
                IRL Template{templates.length > 0 ? ` · ${templates.length}` : ''}
              </span>
              {selectableTemplates.length > 0 && (
                <button
                  onClick={toggleAll}
                  style={{ fontSize: '12px', fontWeight: 600, color: '#4F46E5', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  {allSelected ? 'Deselect all' : 'Select all'}
                </button>
              )}
            </div>

            {/* scroll area */}
            <div style={{ flex: '1 1 0', overflowY: 'auto', padding: '8px 12px', minHeight: 0 }}>
              {loading ? (
                <p style={{ textAlign: 'center', marginTop: '48px', fontSize: '12px', color: '#9CA3AF' }}>Loading templates…</p>
              ) : templates.length === 0 ? (
                <p style={{ textAlign: 'center', marginTop: '48px', fontSize: '12px', color: '#9CA3AF' }}>No template documents found.</p>
              ) : templates.map(t => {
                const alreadyAdded = existingSet.has(t.doc_name);
                const entry = selectedMap.get(t.id);
                const isChecked = !!entry;

                if (alreadyAdded) return (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '9px 12px', borderRadius: '8px', opacity: 0.4, marginBottom: '2px' }}>
                    <input type="checkbox" checked readOnly disabled style={{ marginTop: '2px', width: '15px', height: '15px', flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.doc_name}</p>
                      {t.description && <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#9CA3AF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description}</p>}
                    </div>
                    <span style={{ flexShrink: 0, fontSize: '10px', fontWeight: 700, color: '#9CA3AF', border: '1px solid #D1D5DB', borderRadius: '4px', padding: '2px 7px', marginTop: '1px' }}>Added</span>
                  </div>
                );

                return (
                  <div
                    key={t.id}
                    onClick={() => toggleTemplate(t.id)}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: '10px',
                      padding: '9px 12px', borderRadius: '8px', cursor: 'pointer',
                      background: isChecked ? '#EEF2FF' : 'transparent',
                      marginBottom: '2px', transition: 'background 0.1s',
                    }}
                    onMouseEnter={e => { if (!isChecked) e.currentTarget.style.background = '#F9FAFB'; }}
                    onMouseLeave={e => { if (!isChecked) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleTemplate(t.id)}
                      onClick={e => e.stopPropagation()}
                      style={{ marginTop: '2px', width: '15px', height: '15px', flexShrink: 0, cursor: 'pointer', accentColor: '#4F46E5' }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: isChecked ? '#4F46E5' : '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.doc_name}
                      </p>
                      {t.description && (
                        <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#9CA3AF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description}</p>
                      )}
                    </div>
                    {isChecked && (
                      <label
                        onClick={e => e.stopPropagation()}
                        style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', marginTop: '2px' }}
                      >
                        <input
                          type="checkbox"
                          checked={entry!.required}
                          onChange={() => {}}
                          onClick={e => toggleRequired(t.id, e)}
                          style={{ width: '13px', height: '13px', cursor: 'pointer', accentColor: '#C0392B' }}
                        />
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#C0392B', userSelect: 'none' }}>Required</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT — custom document */}
          <div style={{ width: '50%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* col sub-header */}
            <div style={{ padding: '10px 20px', borderBottom: '1px solid #EAEBF0', flexShrink: 0 }}>
              <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF' }}>Custom Document</span>
            </div>

            {/* scroll area */}
            <div style={{ flex: '1 1 0', overflowY: 'auto', padding: '20px', minHeight: 0 }}>

              {/* Document Name */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '7px' }}>
                  Document Name <span style={{ color: '#C0392B' }}>*</span>
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCustomDoc()}
                  placeholder="e.g. Board Resolution"
                  style={{
                    display: 'block', width: '100%', boxSizing: 'border-box',
                    padding: '10px 14px', fontSize: '13px', color: '#111827',
                    border: '1px solid #DCDEE6', borderRadius: '8px',
                    outline: 'none', fontFamily: 'inherit', background: '#fff',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#4F46E5'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,69,160,0.1)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = '#DCDEE6'; e.currentTarget.style.boxShadow = 'none'; }}
                />
              </div>

              {/* Description */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: '7px' }}>
                  Description <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0, fontSize: '11px' }}>(optional)</span>
                </label>
                <input
                  type="text"
                  value={customDesc}
                  onChange={e => setCustomDesc(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCustomDoc()}
                  placeholder="Short note about this document"
                  style={{
                    display: 'block', width: '100%', boxSizing: 'border-box',
                    padding: '10px 14px', fontSize: '13px', color: '#111827',
                    border: '1px solid #DCDEE6', borderRadius: '8px',
                    outline: 'none', fontFamily: 'inherit', background: '#fff',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = '#4F46E5'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,69,160,0.1)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = '#DCDEE6'; e.currentTarget.style.boxShadow = 'none'; }}
                />
              </div>

              {/* Mark as Required */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none', marginBottom: '16px' }}>
                <input
                  type="checkbox"
                  checked={customRequired}
                  onChange={e => setCustomRequired(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#C0392B', flexShrink: 0 }}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>Mark as Required</span>
              </label>

              {/* Add to list */}
              <button
                onClick={addCustomDoc}
                disabled={!customName.trim()}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                  width: '100%', padding: '11px', fontSize: '13px', fontWeight: 600,
                  color: '#fff', background: customName.trim() ? '#4F46E5' : '#B0B4D8',
                  border: 'none', borderRadius: '8px',
                  cursor: customName.trim() ? 'pointer' : 'not-allowed',
                  fontFamily: 'inherit', marginBottom: '20px',
                }}
              >
                <HiOutlinePlus style={{ width: '16px', height: '16px' }} />
                Add to list
              </button>

              {/* Added custom docs list */}
              {customList.length > 0 && (
                <div>
                  <p style={{ margin: '0 0 10px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF' }}>
                    Added ({customList.length})
                  </p>
                  {customList.map((c, idx) => (
                    <div key={idx} style={{
                      display: 'flex', alignItems: 'flex-start', gap: '10px',
                      padding: '10px 12px', background: '#F5F6FA', borderRadius: '8px',
                      marginBottom: '6px',
                    }}>
                      <HiOutlineDocumentText style={{ width: '16px', height: '16px', color: '#9CA3AF', flexShrink: 0, marginTop: '1px' }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#111827', wordBreak: 'break-all' }}>{c.doc_name}</span>
                          {c.required && (
                            <span style={{ flexShrink: 0, fontSize: '10px', fontWeight: 700, color: '#C0392B', background: '#FEF4F2', border: '1px solid #F4C5BD', borderRadius: '4px', padding: '1px 6px' }}>
                              Required
                            </span>
                          )}
                        </div>
                        {c.description && <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#9CA3AF', wordBreak: 'break-all' }}>{c.description}</p>}
                      </div>
                      <button
                        onClick={() => removeCustom(idx)}
                        style={{ flexShrink: 0, width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', borderRadius: '5px' }}
                        onMouseEnter={e => (e.currentTarget.style.color = '#C0392B')}
                        onMouseLeave={e => (e.currentTarget.style.color = '#9CA3AF')}
                      >
                        <HiOutlineTrash style={{ width: '14px', height: '14px' }} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 24px', borderTop: '1px solid #EAEBF0',
          flexShrink: 0, gap: '12px',
        }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: '12px', color: error ? '#C0392B' : '#9CA3AF' }}>
            {error ?? (totalToAdd > 0 ? `${totalToAdd} document${totalToAdd !== 1 ? 's' : ''} ready to add` : 'Nothing selected yet')}
          </span>
          <div style={{ display: 'flex', gap: '10px', flexShrink: 0 }}>
            <button
              onClick={onClose}
              style={{
                padding: '9px 20px', fontSize: '13px', fontWeight: 600,
                color: '#374151', background: '#fff', border: '1px solid #DCDEE6',
                borderRadius: '8px', cursor: 'pointer', fontFamily: 'inherit',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = '#F9FAFB')}
              onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
            >
              Cancel
            </button>
            <button
              disabled={totalToAdd === 0 || adding}
              onClick={handleAdd}
              style={{
                padding: '9px 24px', fontSize: '13px', fontWeight: 600,
                color: '#fff', background: totalToAdd === 0 || adding ? '#B0B4D8' : '#4F46E5',
                border: 'none', borderRadius: '8px',
                cursor: totalToAdd === 0 || adding ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {adding ? 'Adding…' : totalToAdd > 0 ? `Add ${totalToAdd} Document${totalToAdd !== 1 ? 's' : ''}` : 'Add Documents'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
