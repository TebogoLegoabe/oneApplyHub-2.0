import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { formatCurrency } from '../../utils/format';
import { travelFrom } from '../../utils/geo';
import { DistanceBadge, NsfasBadge, PropertyImage, RatingPill, ResidenceName } from './PropertyBits';

/**
 * Compact result card for the map view: photo on the left, details on the right.
 * `variant="list"` sits in the results panel beside the map and on the dashboard; it
 * adapts to its own width (see .oah-result in index.css), so a narrow card gets a smaller
 * photo and the rating under the name. `variant="carousel"` is the card in the swipeable
 * strip over the map on phones, where the name gets the full width and the rating and
 * walking time sit underneath it. The whole card is one stretched link to the residence,
 * as on PropertyCard.
 */
const MapResultCard = ({ property, origin, active = false, onHover, variant = 'list' }) => {
  const travel = travelFrom(property, origin);
  const carousel = variant === 'carousel';
  const hasRange = property.price_max && property.price_max !== property.price_min;
  const rating = <RatingPill rating={property.average_rating} count={property.review_count} className="px-1.5 py-0.5" />;
  const distance = travel && <DistanceBadge travel={travel} size="sm" showLabel={false} compact={carousel} />;

  return (
    <article
      onMouseEnter={onHover ? () => onHover(property.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
      className={cn(
        'oah-result group relative flex overflow-hidden rounded-xl border bg-white transition-colors dark:bg-slate-900',
        // Small phones need a second line for the rating and walking time.
        carousel ? 'h-[8.5rem] shadow-float min-[400px]:h-[7.5rem]' : 'shadow-card',
        active
          ? 'border-brand-600 ring-1 ring-brand-600 dark:border-brand-400 dark:ring-brand-400'
          : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700',
      )}
      data-testid={carousel ? 'map-carousel-card' : 'map-list-card'}
    >
      <div className={cn('relative shrink-0 overflow-hidden', carousel ? 'w-24' : 'oah-result__photo min-h-[7.5rem]')}>
        <PropertyImage property={property} showLabel={false} iconClassName="h-7 w-7" />
        {property.nsfas_accredited && <NsfasBadge className="absolute left-1.5 top-1.5 px-1.5 text-[10px]" />}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-3">
        <div className={carousel ? 'flex' : 'oah-result__head'}>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-950 transition-colors group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
            <Link
              to={`/properties/${property.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-brand-500"
            >
              <ResidenceName name={property.name} />
            </Link>
          </h3>
          {!carousel && <div className="shrink-0">{rating}</div>}
        </div>

        {carousel ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">{rating}{distance}</div>
        ) : (
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{property.address}</p>
        )}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-1.5">
          {!carousel && (distance || <span />)}
          <p className="whitespace-nowrap text-sm font-bold text-ink-950 dark:text-white">
            {hasRange && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">From </span>}
            {formatCurrency(property.price_min)}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400"> /month</span>
          </p>
        </div>
      </div>
    </article>
  );
};

export default MapResultCard;
