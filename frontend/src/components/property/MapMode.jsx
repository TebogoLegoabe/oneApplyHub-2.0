import { useEffect, useRef } from 'react';
import { ArrowLeft, MapPinned, SearchX } from 'lucide-react';
import { Button, Skeleton } from '../ui';
import MapResultCard from './MapResultCard';

const scrollBehavior = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * Full-screen map mode, like the map on booking sites: a toolbar on top, the results
 * panel on the left (desktop) and the map filling the rest. Escape and "Back to the list"
 * leave it; the page behind can't scroll while it is open.
 */
export const MapModeShell = ({ onClose, onEscape, toolbar, panel, children }) => {
  const closeRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') (onEscape || onClose)(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, onEscape]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-white animate-fade-in dark:bg-slate-950" role="dialog" aria-modal="true" aria-label="Map of residences">
      <h1 className="sr-only">Map of residences</h1>
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800 lg:gap-3 lg:px-5">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="inline-flex h-10 min-w-[2.5rem] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 lg:px-3.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only lg:not-sr-only">Back to the list</span>
        </button>
        {toolbar}
      </div>
      <div className="flex min-h-0 flex-1">
        {panel && (
          <aside className="flex w-[420px] shrink-0 flex-col border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40" aria-label="Residences in this map area">
            {panel}
          </aside>
        )}
        <div className="relative min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
};

/**
 * Desktop results panel: the residences inside the visible map area, in the page's sort
 * order. Hovering a card lights up its pin; clicking a pin highlights and reveals its card.
 */
export const MapResultsList = ({ results, total, loading, origin, hoverId, selectedId, onHover, header, onClearFilters }) => {
  const listRef = useRef(null);

  // Keep the selected residence in view, also after the list changes (the pin card pans the map).
  useEffect(() => {
    if (selectedId == null) return;
    listRef.current?.querySelector(`[data-property-id="${selectedId}"]`)?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
  }, [selectedId, results]);

  const count = results.length;
  return (
    <>
      <div className="border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-950 dark:text-white" aria-live="polite">
          {loading && !total ? 'Loading residences…' : `${count} residence${count === 1 ? '' : 's'} in this map area`}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {total} on the map · Move or zoom the map to update the list
        </p>
        {header}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4" ref={listRef}>
        {loading && !total ? (
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 rounded-xl" />)}
          </div>
        ) : count > 0 ? (
          <ul className="space-y-3">
            {results.map((property) => (
              <li key={property.id} data-property-id={property.id}>
                <MapResultCard
                  property={property}
                  origin={origin}
                  active={property.id === hoverId || property.id === selectedId}
                  onHover={onHover}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {total ? <MapPinned className="h-5 w-5" aria-hidden="true" /> : <SearchX className="h-5 w-5" aria-hidden="true" />}
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {total ? 'Nothing in this part of the map' : 'No residences match your filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {total ? 'Zoom out or drag the map to see more residences.' : 'Try a bigger radius or fewer filters.'}
            </p>
            {!total && onClearFilters && <Button size="sm" variant="secondary" className="mt-4" onClick={onClearFilters}>Clear filters</Button>}
          </div>
        )}
      </div>
    </>
  );
};

/**
 * Phone carousel over the bottom of the map: one photo card per residence. Tapping a pin
 * scrolls to its card; swiping to a card selects that residence so the map shows its pin.
 */
export const MapCarousel = ({ results, origin, selectedId, onSwipeSelect }) => {
  const scrollerRef = useRef(null);
  const programmaticRef = useRef(false);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  // The strip only renders once results arrive, so the swipe listener attaches then.
  const hasResults = results.length > 0;

  useEffect(() => {
    if (selectedId == null) return undefined;
    const card = scrollerRef.current?.querySelector(`[data-property-id="${selectedId}"]`);
    if (!card) return undefined;
    programmaticRef.current = true;
    card.scrollIntoView({ inline: 'center', block: 'nearest', behavior: scrollBehavior() });
    const timer = setTimeout(() => { programmaticRef.current = false; }, 700);
    return () => clearTimeout(timer);
  }, [selectedId]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;
    let timer;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (programmaticRef.current) return;
        const frame = scroller.getBoundingClientRect();
        const middle = frame.left + frame.width / 2;
        let closest = null;
        let closestDistance = Infinity;
        scroller.querySelectorAll('[data-property-id]').forEach((card) => {
          const box = card.getBoundingClientRect();
          const distance = Math.abs(box.left + box.width / 2 - middle);
          if (distance < closestDistance) { closestDistance = distance; closest = card; }
        });
        const id = closest ? Number(closest.dataset.propertyId) : null;
        if (id != null && id !== selectedRef.current) onSwipeSelect(id);
      }, 150);
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      clearTimeout(timer);
    };
  }, [onSwipeSelect, hasResults]);

  if (!hasResults) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[500] pb-4">
      <ul
        ref={scrollerRef}
        className="no-scrollbar pointer-events-auto flex snap-x snap-mandatory gap-3 overflow-x-auto px-[7.5%] pb-1 pt-2"
        aria-label="Residences on the map"
      >
        {results.map((property) => (
          <li key={property.id} data-property-id={property.id} className="w-[85%] max-w-sm shrink-0 snap-center">
            <MapResultCard variant="carousel" property={property} origin={origin} active={property.id === selectedId} />
          </li>
        ))}
      </ul>
    </div>
  );
};
