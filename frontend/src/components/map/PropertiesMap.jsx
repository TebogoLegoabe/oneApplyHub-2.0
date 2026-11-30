import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import { Loader2, MapPinOff, X } from 'lucide-react';
import { CAMPUSES } from '../../constants/campuses';
import { cn } from '../../utils/cn';
import { formatCurrency } from '../../utils/format';
import { hasCoords, travelFrom } from '../../utils/geo';
import { DistanceBadge, NsfasBadge, PropertyImage, RatingPill, UniversityBadge } from '../property/PropertyBits';
import BaseMap, { FitToPoints } from './BaseMap';
import CampusMarkers from './CampusMarkers';
import ClusterLayer from './ClusterLayer';
import { meIcon } from './icons';

const Legend = () => (
  // Stops short of the zoom buttons on the right, however narrow the phone.
  <div className="pointer-events-none absolute left-3 top-3 z-[400] flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-[11px] font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-600" />Wits</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-coral-500" />UJ</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink-600" />Both</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-brand-700" /><span className="h-2.5 w-2.5 rounded-[3px] bg-coral-600" /><span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-700" />Campuses<span className="hidden min-[420px]:inline">&nbsp;&amp; colleges</span></span>
  </div>
);

/** Reports the visible area as plain numbers, so pages can filter by it without importing Leaflet. */
const BoundsWatcher = ({ onChange }) => {
  const map = useMap();
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    const report = () => {
      const bounds = map.getBounds();
      callback.current?.({ south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() });
    };
    map.whenReady(report);
    map.on('moveend', report);
    return () => { map.off('moveend', report); };
  }, [map]);
  return null;
};

/**
 * Pans (without zooming) so the focused residence sits in the middle of the map area left
 * clear by the cards over its bottom edge, like booking sites do when you swipe their cards.
 */
const FocusOn = ({ focus, properties, offsetBottom = 0 }) => {
  const map = useMap();
  const propertiesRef = useRef(properties);
  propertiesRef.current = properties;
  useEffect(() => {
    const property = focus && propertiesRef.current.find((item) => item.id === focus.id);
    if (!property || !hasCoords(property)) return;
    const zoom = map.getZoom();
    const target = map.project([Number(property.latitude), Number(property.longitude)], zoom).add([0, offsetBottom / 2]);
    map.panTo(map.unproject(target, zoom), { animate: true, duration: 0.4 });
  }, [map, focus, offsetBottom]);
  return null;
};

/**
 * Booking-style card that opens over the clicked pin: photo on top, then name, rating,
 * distance and price. Leaflet keeps it anchored to the pin and pans the map so it fits.
 * Clicking elsewhere on the map closes it.
 */
const PinCard = ({ property, origin, onClose }) => {
  const travel = travelFrom(property, origin);
  const hasRange = property.price_max && property.price_max !== property.price_min;
  // A stable position: react-leaflet reopens the popup whenever this array changes.
  const position = useMemo(() => [Number(property.latitude), Number(property.longitude)], [property.latitude, property.longitude]);
  const handlers = useMemo(() => ({ remove: () => onClose?.() }), [onClose]);

  return (
    <Popup
      position={position}
      offset={[0, -30]}
      closeButton={false}
      minWidth={288}
      maxWidth={288}
      autoPanPaddingTopLeft={[16, 64]}
      autoPanPaddingBottomRight={[16, 16]}
      className="oah-popup"
      eventHandlers={handlers}
    >
      <article className="font-sans text-sm leading-normal" data-testid="map-preview-card">
        <div className="relative h-36 bg-slate-100 dark:bg-slate-800">
          <PropertyImage property={property} iconClassName="h-8 w-8" />
          <div className="absolute left-2 top-2 flex gap-1">
            <UniversityBadge university={property.university} />
            {property.nsfas_accredited && <NsfasBadge long />}
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow transition-colors hover:bg-white hover:text-slate-950"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-950 dark:text-white">{property.name}</h3>
            <RatingPill rating={property.average_rating} count={property.review_count} className="px-1.5 py-0.5" />
          </div>
          <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{property.address}</div>
          {travel && <DistanceBadge travel={travel} size="sm" className="mt-2" />}
          <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <div className="whitespace-nowrap text-base font-bold text-ink-950 dark:text-white">
              {hasRange && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">From </span>}
              {formatCurrency(property.price_min)}
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400"> /month</span>
            </div>
            <Link
              to={`/properties/${property.id}`}
              className="shrink-0 rounded-lg bg-coral-600 px-3 py-2 text-xs font-semibold !text-white transition-colors hover:bg-coral-700"
            >
              View residence
            </Link>
          </div>
        </div>
      </article>
    </Popup>
  );
};

/**
 * Map of residences with campus markers. Pins are clustered. With `preview="popup"`,
 * clicking a pin opens a photo card over it; with `preview="none"` the page shows its own
 * cards (the phone carousel). `onBoundsChange` reports the visible area, and `focus`
 * ({ id }) pans the map to that residence. `fitPaddingBottom` keeps
 * pins clear of cards laid over the bottom of the map.
 */
const PropertiesMap = ({
  properties = [],
  loading = false,
  origin = null,
  activeId = null,
  onHover,
  selectedId = null,
  onSelect,
  onBoundsChange,
  focus = null,
  preview = 'popup',
  fitPaddingBottom = 0,
  unmapped = 0,
  fitKey,
  className,
  scrollWheelZoom = false,
  interactive = true,
  showLegend = true,
  label = 'Map of student accommodation near Wits and UJ',
}) => {
  const located = useMemo(() => properties.filter(hasCoords), [properties]);
  const selected = located.find((property) => property.id === selectedId) || null;
  const points = useMemo(() => {
    const list = located.map((property) => [Number(property.latitude), Number(property.longitude)]);
    if (origin) list.push([origin.lat, origin.lng]);
    return list;
  }, [located, origin]);
  const computedFitKey = fitKey ?? `${origin?.id || 'none'}|${located.map((property) => property.id).join(',')}`;
  const originCampusId = origin?.kind === 'campus' ? origin.id : null;
  const closePreview = useCallback(() => onSelect?.(null), [onSelect]);

  return (
    <div className={cn('relative isolate overflow-hidden', className)} data-testid="properties-map">
      <BaseMap label={label} scrollWheelZoom={scrollWheelZoom} interactive={interactive}>
        <CampusMarkers campuses={CAMPUSES} activeId={originCampusId} />
        {origin?.kind === 'me' && (
          <Marker position={[origin.lat, origin.lng]} icon={meIcon()} keyboard={false} zIndexOffset={950}>
            <Tooltip direction="top" offset={[0, -10]} className="oah-tooltip">You are here</Tooltip>
          </Marker>
        )}
        <ClusterLayer properties={located} activeId={selectedId ?? activeId} onSelect={onSelect} onHover={onHover} interactive={interactive} />
        <FocusOn focus={focus} properties={located} offsetBottom={fitPaddingBottom} />
        <FitToPoints points={points} fitKey={computedFitKey} paddingBottom={fitPaddingBottom} maxZoom={16} />
        {onBoundsChange && <BoundsWatcher onChange={onBoundsChange} />}
        {preview === 'popup' && selected && <PinCard key={selected.id} property={selected} origin={origin} onClose={closePreview} />}
      </BaseMap>

      {showLegend && <Legend />}

      {loading && (
        <div className="pointer-events-none absolute right-14 top-3 z-[400] inline-flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs font-semibold text-slate-600 shadow-lg dark:bg-slate-900/90 dark:text-slate-300" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" aria-hidden="true" />Updating map…
        </div>
      )}

      {unmapped > 0 && (
        <p className="pointer-events-none absolute left-3 top-14 z-[400] inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:bg-slate-900/95 dark:text-slate-300 lg:bottom-8 lg:left-auto lg:right-3 lg:top-auto">
          <MapPinOff className="h-3.5 w-3.5" aria-hidden="true" />
          {unmapped} without a map pin yet
        </p>
      )}
    </div>
  );
};

export default PropertiesMap;
