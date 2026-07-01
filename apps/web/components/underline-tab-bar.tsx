'use client';

export interface UnderlineTab {
  id: string;
  label: string;
}

interface Props {
  readonly tabs: readonly UnderlineTab[];
  readonly activeId: string;
  readonly onSelect: (id: string) => void;
}

export function UnderlineTabBar({ tabs, activeId, onSelect }: Props) {
  return (
    <>
      {tabs.map(({ id, label }) => (
        <button
          key={id}
          role="tab"
          aria-selected={id === activeId}
          onClick={() => onSelect(id)}
          className={`px-5 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            id === activeId
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-canvas-500 hover:text-canvas-700'
          }`}
        >
          {label}
        </button>
      ))}
    </>
  );
}
