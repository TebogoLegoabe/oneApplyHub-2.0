import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import Button from './Button';

/** Page numbers to show around the current page, with '…' gaps: [1, '…', 4, 5, 6, '…', 12]. */
export const pageItems = (page, totalPages) => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((item) => item >= 1 && item <= totalPages).sort((a, b) => a - b);
  return sorted.flatMap((item, index) => (index > 0 && item - sorted[index - 1] > 1 ? ['…', item] : [item]));
};

/** The slice of `items` on a page (1-based), for lists paged in the browser. */
export const paginate = (items, page, perPage) => {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), totalPages);
  return { pageItems: items.slice((current - 1) * perPage, current * perPage), page: current, totalPages };
};

const scrollBehavior = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * Previous / numbered pages / Next. Pass `scrollTo` (a ref to the top of the list) so a page
 * change brings the student back to the first result instead of leaving them at the bottom.
 */
const Pagination = ({ page, totalPages, onChange, scrollTo, label = 'Pagination', className }) => {
  if (!totalPages || totalPages <= 1) return null;
  const go = (next) => {
    if (next < 1 || next > totalPages || next === page) return;
    onChange(next);
    scrollTo?.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  };

  return (
    <nav className={cn('mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row', className)} aria-label={label}>
      <Button variant="secondary" onClick={() => go(page - 1)} disabled={page <= 1} className="w-full sm:w-auto">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />Previous
      </Button>
      <ol className="hidden items-center gap-1 sm:flex">
        {pageItems(page, totalPages).map((item, index) => (
          <li key={`${item}-${index}`}>
            {item === '…' ? (
              <span className="px-1.5 text-sm text-slate-400" aria-hidden="true">…</span>
            ) : (
              <button
                type="button"
                onClick={() => go(item)}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item}`}
                className={cn(
                  'h-9 min-w-[2.25rem] rounded-lg px-2 text-sm font-semibold transition-colors',
                  item === page
                    ? 'bg-ink-950 text-white dark:bg-white dark:text-ink-950'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                {item}
              </button>
            )}
          </li>
        ))}
      </ol>
      <span className="text-sm font-medium text-slate-500 dark:text-slate-400 sm:sr-only" aria-live="polite">Page {page} of {totalPages}</span>
      <Button variant="secondary" onClick={() => go(page + 1)} disabled={page >= totalPages} className="w-full sm:w-auto">
        Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );
};

export default Pagination;
