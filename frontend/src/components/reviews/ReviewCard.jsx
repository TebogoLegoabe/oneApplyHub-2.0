import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ThumbsDown, ThumbsUp, XCircle } from 'lucide-react';
import { REVIEW_CATEGORIES, ratingWord } from '../../constants/reviews';
import { cn } from '../../utils/cn';
import { formatDate, getUniversityCode } from '../../utils/format';
import { ResidenceName } from '../property/PropertyBits';

const LONG_REVIEW = 280;

/** Score out of 5 in a solid square, with its word ("Very good") beside it. */
export const ScoreBadge = ({ score, size = 'md', showWord = true, wordClassName, className }) => (
  <span className={cn('inline-flex items-center gap-2', className)}>
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-lg bg-ink-950 font-bold text-white dark:bg-white dark:text-ink-950',
        size === 'lg' ? 'h-14 w-14 text-2xl' : 'h-9 w-9 text-sm',
      )}
    >
      {Number(score).toFixed(size === 'lg' ? 1 : 0)}
      <span className="sr-only"> out of 5</span>
    </span>
    {showWord && <span className={cn('font-semibold text-slate-900 dark:text-white', size === 'lg' ? 'text-lg' : 'text-sm', wordClassName)}>{ratingWord(score)}</span>}
  </span>
);

/**
 * One student review: who wrote it, the score, the text (with "Read more" for long ones),
 * category scores, what worked and what didn't, and the helpful vote. `variant="card"` is a
 * bordered card for lists; `variant="plain"` sits inside a section with dividers.
 */
const ReviewCard = ({ review, onHelpful, helpfulMarked = false, helpfulPending = false, showProperty = false, variant = 'card' }) => {
  const [expanded, setExpanded] = useState(false);
  const rating = review.overall_rating || review.rating || 0;
  const anonymous = review.anonymous || review.author === 'Anonymous';
  const author = anonymous ? 'Anonymous student' : (review.author || review.user?.name || 'Student');
  const meta = [review.author_year, getUniversityCode(review.author_university)].filter(Boolean).join(' · ');
  const text = review.review_text || review.comment || '';
  const long = text.length > LONG_REVIEW;
  const categories = REVIEW_CATEGORIES.filter(({ field }) => review[field] > 0);
  const recommends = review.recommend ?? review.would_recommend;

  return (
    <article
      className={cn(
        variant === 'card' && 'rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6',
      )}
      data-testid="review-card"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200" aria-hidden="true">
            {anonymous ? 'A' : author.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">{author}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {[meta, formatDate(review.created_at)].filter(Boolean).join(' · ')}
            </p>
            {showProperty && review.property_id && (
              <Link to={`/properties/${review.property_id}`} className="mt-1 inline-flex max-w-full items-start gap-1 text-sm font-semibold leading-snug text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">
                <span className="min-w-0">{review.property_name ? <ResidenceName name={review.property_name} /> : 'View residence'}</span>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
        {/* On phones the number alone saves room for the author and residence name. */}
        <ScoreBadge score={rating} wordClassName="hidden sm:inline" className="shrink-0" />
      </div>

      {text && (
        <div className="mt-4">
          <p className={cn('whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300', long && !expanded && 'line-clamp-4')}>{text}</p>
          {long && (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              className="mt-1 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      )}

      {categories.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Category scores">
          {categories.map(({ field, label }) => (
            <li key={field} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {label}
              <span className="font-bold text-slate-900 dark:text-white">{review[field]}</span>
            </li>
          ))}
        </ul>
      )}

      {(review.pros || review.cons) && (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {review.pros && (
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />What worked well
              </p>
              <p className="text-sm text-emerald-950/80 dark:text-emerald-100/80">{review.pros}</p>
            </div>
          )}
          {review.cons && (
            <div className="rounded-xl border border-red-100 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
              <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300">
                <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />What could improve
              </p>
              <p className="text-sm text-red-950/80 dark:text-red-100/80">{review.cons}</p>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        {recommends ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Recommends this residence
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <XCircle className="h-4 w-4" aria-hidden="true" />Doesn&apos;t recommend it
          </span>
        )}
        {onHelpful && (
          <button
            type="button"
            onClick={() => onHelpful(review.id)}
            disabled={helpfulMarked || helpfulPending}
            aria-pressed={helpfulMarked}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed',
              helpfulMarked
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                : 'text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:text-brand-700 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800 dark:hover:text-brand-300',
            )}
          >
            <ThumbsUp className={cn('h-3.5 w-3.5', helpfulMarked && 'fill-current')} aria-hidden="true" />
            {helpfulMarked ? 'Marked helpful' : 'Helpful'} · {review.helpful_count || 0}
          </button>
        )}
      </div>
    </article>
  );
};

export default ReviewCard;
