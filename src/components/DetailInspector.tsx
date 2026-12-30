import React from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { SelectedItem } from '../types/portfolio';
import { formatCompactNumber, formatUpdatedDate } from '../utils/github';

interface DetailInspectorProps {
  item: SelectedItem;
  onClose: () => void;
}

export const DetailInspector: React.FC<DetailInspectorProps> = ({ item, onClose }) => {
  if (!item) return null;

  return (
    <aside
      aria-label={item.type === 'project' ? 'Project details' : 'Skill details'}
      className="fixed top-16 right-4 z-20 w-[min(360px,92vw)] rounded-xl border border-slate-300/90 bg-[#f4f6f9]/95 p-5 shadow-xl dark:border-slate-700/85 dark:bg-[#0e1522]/95 sm:top-20 sm:right-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {item.type === 'project' ? (
            <>
              <p className="font-mono-tabular text-xs text-zinc-600 dark:text-slate-400">
                {item.data.language} · {formatCompactNumber(item.data.stars)} stars ·{' '}
                {formatUpdatedDate(item.data.updatedAt)}
              </p>
              <h2 className="font-display mt-1 text-lg font-semibold leading-snug text-zinc-950 dark:text-white">
                {item.data.displayName}
              </h2>
            </>
          ) : (
            <>
              <p className="font-mono-tabular text-xs text-zinc-600 dark:text-slate-400">
                {item.data.category} · {item.data.years}
              </p>
              <h2 className="font-display mt-1 text-lg font-semibold leading-snug text-zinc-950 dark:text-white">
                {item.data.name}
              </h2>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-slate-300">
        {item.type === 'project' ? item.data.description : item.data.summary}
      </p>

      {/* Unboxed typographic topic/tool list separated by middle dots */}
      {item.type === 'project' && item.data.topics.length > 0 && (
        <p className="mt-3 text-xs text-zinc-600 dark:text-slate-400">
          {item.data.topics.join(' · ')}
        </p>
      )}
      {item.type === 'skill' && item.data.tools.length > 0 && (
        <p className="mt-3 text-xs text-zinc-600 dark:text-slate-400">
          {item.data.tools.join(' · ')}
        </p>
      )}

      {item.type === 'project' && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-3.5 dark:border-slate-800">
          <a
            href={item.data.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:bg-[#d9a05b] dark:text-[#0d1117] dark:hover:bg-[#e5b374]"
          >
            <span>View on GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          {item.data.homepage && (
            <a
              href={item.data.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 underline decoration-zinc-400 underline-offset-4 transition-colors hover:text-zinc-950 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white"
            >
              <span>Live demo</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </aside>
  );
};
