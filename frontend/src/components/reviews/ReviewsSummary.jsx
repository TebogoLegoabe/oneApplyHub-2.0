import { useId } from 'react';
import { Star } from 'lucide-react';
import { REVIEW_CATEGORIES } from '../../constants/reviews';
import { cn } from '../../utils/cn';
import { Skeleton } from '../ui';
import { ScoreBadge } from './ReviewCard';

const Bar = ({ percent }) => (
  <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
    <span className="absolute inset-y-0 left-0 rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </span>
);

const FRAME = 'rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6';

/**
 * Overall picture of the reviews in view: the average score and its word, how many
 * students would recommend their residence, the spread of star ratings, and the
 * average for each category.
 *
 * `plain` drops the card frame and uses two columns, for narrower spots such as inside a
 * residence's reviews; `headingLevel` keeps the page's heading outline right there.
 */
const ReviewsSummary = ({ summary, loading, plain = false, headingLevel = 'h2', className }) => {
  const headingId = useId();
  if (loading && !summary) {
    return (
      <div className={cn('grid gap-6', plain ? 'sm:grid-cols-2' : cn(FRAME, 'lg:grid-cols-3'), className)} aria-hidden="true">
        {Array.from({ length: plain ? 2 : 3 }).map((_, index) => <Skeleton key={index} className="h-32 rounded-lg" />)}
      </div>
    );
  }
  if (!summary?.count) return null;

  const Heading = headingLevel;
  const SubHeading = `h${Math.min(Number(headingLevel.slice(1)) + 1, 6)}`;
  const { count, average, recommend_pct: recommendPct, distribution = {}, categories = {} } = summary;
  const scored = REVIEW_CATEGORIES.filter(({ key }) => categories[key] != null);

  return (
    <section
      className={cn(
        'grid gap-6',
        plain ? 'sm:grid-cols-2 sm:gap-x-8' : cn(FRAME, 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-8'),
        className,
      )}
      aria-labelledby={headingId}
    >
      <div>
        <Heading id={headingId} className="text-sm font-semibold text-slate-500 dark:text-slate-400">Overall rating</Heading>
        <ScoreBadge score={average} size="lg" className="mt-3" />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          From <span className="font-semibold text-slate-900 dark:text-white">{count}</span> student review{count === 1 ? '' : 's'}
        </p>
        {recommendPct != null && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">{recommendPct}%</span> would recommend their residence
          </p>
        )}
      </div>

      <div>
        <SubHeading className="text-sm font-semibold text-slate-500 dark:text-slate-400">Star ratings</SubHeading>
        <ul className="mt-3 space-y-2">
          {[5, 4, 3, 2, 1].map((stars) => {
            const total = distribution[String(stars)] || 0;
            return (
              <li key={stars} className="flex items-center gap-3 text-sm">
                <span className="inline-flex w-9 shrink-0 items-center gap-1 font-medium text-slate-700 dark:text-slate-200" aria-hidden="true">
                  {stars}<Star className="h-3.5 w-3.5 fill-gold-400 text-gold-500" />
                </span>
                <Bar percent={count ? (100 * total) / count : 0} />
                <span className="w-6 shrink-0 text-right tabular-nums text-slate-600 dark:text-slate-300" aria-hidden="true">{total}</span>
                <span className="sr-only">{`${stars} star${stars === 1 ? '' : 's'}: ${total} review${total === 1 ? '' : 's'}`}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={cn(plain && 'sm:col-span-2')}>
        <SubHeading className="text-sm font-semibold text-slate-500 dark:text-slate-400">Category scores</SubHeading>
        {scored.length ? (
          <dl className={cn('mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2', !plain && 'lg:grid-cols-1')}>
            {scored.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3 text-sm">
                <dt className="w-28 shrink-0 truncate text-slate-700 dark:text-slate-200">{label}</dt>
                <dd className="flex min-w-0 flex-1 items-center gap-3">
                  <Bar percent={(categories[key] / 5) * 100} />
                  <span className="w-8 shrink-0 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{Number(categories[key]).toFixed(1)}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Category scores appear once students rate them.</p>
        )}
      </div>
    </section>
  );
};

export default ReviewsSummary;
