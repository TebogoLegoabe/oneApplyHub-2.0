import { Star } from 'lucide-react';
import { REVIEW_CATEGORIES } from '../../constants/reviews';
import { Skeleton } from '../ui';
import { ScoreBadge } from './ReviewCard';

const Bar = ({ percent }) => (
  <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
    <span className="absolute inset-y-0 left-0 rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </span>
);

/**
 * Overall picture of the reviews in view: the average score and its word, how many
 * students would recommend their residence, the spread of star ratings, and the
 * average for each category.
 */
const ReviewsSummary = ({ summary, loading }) => {
  if (loading && !summary) {
    return (
      <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-32 rounded-lg" />)}
      </div>
    );
  }
  if (!summary?.count) return null;

  const { count, average, recommend_pct: recommendPct, distribution = {}, categories = {} } = summary;
  const scored = REVIEW_CATEGORIES.filter(({ key }) => categories[key] != null);

  return (
    <section className="grid gap-6 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-8" aria-labelledby="reviews-summary-heading">
      <div>
        <h2 id="reviews-summary-heading" className="text-sm font-semibold text-slate-500 dark:text-slate-400">Overall rating</h2>
        <ScoreBadge score={average} size="lg" className="mt-3" />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          From <span className="font-semibold text-slate-900 dark:text-white">{count}</span> verified review{count === 1 ? '' : 's'}
        </p>
        {recommendPct != null && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">{recommendPct}%</span> would recommend their residence
          </p>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Star ratings</h3>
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

      <div>
        <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Category scores</h3>
        {scored.length ? (
          <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-1">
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
