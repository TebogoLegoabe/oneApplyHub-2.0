import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, ArrowUpDown, Briefcase, GraduationCap, Layers, Search, X } from 'lucide-react';
import { opportunitiesAPI } from '../services/api';
import OpportunityCard from '../components/OpportunityCard';
import { Alert, Button, Chip, CtaBand, EmptyState, Input, PageHeader, Pagination, Select, Skeleton, paginate } from '../components/ui';
import { useDebouncedSearch, useQueryFilters } from '../hooks/useQueryFilters';
import { PHOTOS } from '../constants/photos';
import { byDeadline, deadlineState, isOpen } from '../utils/deadlines';

const PER_PAGE = 10;

const TYPE_FILTERS = [
  { value: 'all', label: 'All types', icon: Layers },
  { value: 'internship', label: 'Internships', icon: Briefcase },
  { value: 'graduate', label: 'Graduate programmes', icon: GraduationCap },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Any deadline' },
  { value: 'open', label: 'Open now' },
  { value: 'closing-soon', label: 'Closing within 30 days' },
  { value: 'closed', label: 'Closed' },
];

const openFirst = (a, b) => Number(isOpen(b)) - Number(isOpen(a));
const SORTS = [
  { value: 'deadline', label: 'Closing soonest', compare: byDeadline },
  { value: 'title', label: 'Name A–Z', compare: (a, b) => openFirst(a, b) || String(a.title).localeCompare(String(b.title)) },
  { value: 'provider', label: 'Company A–Z', compare: (a, b) => openFirst(a, b) || String(a.provider).localeCompare(String(b.provider)) || byDeadline(a, b) },
];

const DEFAULTS = { type: 'all', q: '', status: 'all', sort: 'deadline', page: '1' };

const matchesStatus = (item, status) => {
  if (status === 'all') return true;
  const state = deadlineState(item);
  if (status === 'closed') return state === 'closed';
  if (status === 'closing-soon') return state === 'closing-soon';
  return state !== 'closed';
};

const OpportunitiesPage = () => {
  const { isAuthenticated } = useAuth();
  const [filters, update] = useQueryFilters(DEFAULTS);
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const listTop = useRef(null);
  const [searchDraft, changeSearch, resetSearch] = useDebouncedSearch(filters.q, (value) => update({ q: value }));
  const sort = SORTS.find((item) => item.value === filters.sort) || SORTS[0];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    opportunitiesAPI.getAllOpportunities()
      .then((items) => { if (!cancelled) setOpportunities(items); })
      .catch(() => { if (!cancelled) setError('We could not load opportunities right now. Please try again later.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return opportunities
      .filter((item) => {
        if (filters.type !== 'all' && item.opportunity_type !== filters.type) return false;
        if (!matchesStatus(item, filters.status)) return false;
        if (query && ![item.title, item.provider, item.description, item.field, item.location].some((value) => value && String(value).toLowerCase().includes(query))) return false;
        return true;
      })
      .sort(sort.compare);
  }, [opportunities, filters, sort]);

  const { pageItems: visible, page, totalPages } = paginate(filtered, Number(filters.page) || 1, PER_PAGE);

  const openCount = filtered.filter((item) => isOpen(item)).length;
  const internshipCount = opportunities.filter((item) => item.opportunity_type === 'internship').length;
  const graduateCount = opportunities.filter((item) => item.opportunity_type === 'graduate').length;
  const hasActiveFilters = filters.type !== 'all' || filters.status !== 'all' || Boolean(filters.q);
  const listTitle = TYPE_FILTERS.find((item) => item.value === filters.type)?.label || 'All opportunities';

  const clearFilters = () => {
    resetSearch();
    update({ type: 'all', q: '', status: 'all' });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        eyebrow="Opportunities Hub"
        icon={Briefcase}
        title="Internships & graduate programmes"
        description="Vacation work, learnerships, and entry-level programmes to launch your career, with the ones still open first."
        action={<Button to="/bursaries" variant="inverse" size="sm">Looking for bursaries?</Button>}
        image={PHOTOS.mandelaBridge}
        className="mb-4"
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { value: filtered.length, label: 'Matching' },
          { value: openCount, label: 'Open now' },
          { value: internshipCount, label: 'Internships' },
          { value: graduateCount, label: 'Graduate programmes' },
        ].map(({ value, label }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl font-bold leading-none text-slate-950 dark:text-white">{loading ? <Skeleton className="inline-block h-6 w-8" /> : value}</p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <section className="mb-4 rounded-xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-4" aria-label="Search and filters">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Opportunity type">
            {TYPE_FILTERS.map(({ value, label, icon }) => (
              <Chip key={value} icon={icon} active={filters.type === value} onClick={() => update({ type: value })}>{label}</Chip>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]">
            <Input
              icon={Search}
              type="search"
              aria-label="Search opportunities or providers"
              placeholder="Title, company, field or location"
              wrapperClassName="sm:col-span-2 xl:col-span-1"
              value={searchDraft}
              onChange={(event) => changeSearch(event.target.value)}
            />
            <Select aria-label="Deadline status" value={filters.status} onChange={(event) => update({ status: event.target.value })}>
              {STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <Select icon={ArrowUpDown} aria-label="Sort opportunities" value={sort.value} onChange={(event) => update({ sort: event.target.value })}>
              {SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </div>
        </div>
      </section>

      {!isAuthenticated && (
        <Alert tone="info" className="mb-4" title="Track opportunities alongside your accommodation application">
          <p>Create a free account to apply for accommodation and keep everything in one dashboard.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button to="/register" size="sm">Create account</Button>
            <Button to="/login" size="sm" variant="secondary">Log in</Button>
          </div>
        </Alert>
      )}

      <div ref={listTop} className="mb-4 flex scroll-mt-24 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-950 dark:text-white sm:text-lg" aria-live="polite">
            {listTitle} <span className="font-medium text-slate-500 dark:text-slate-400">({filtered.length})</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Open opportunities first, then by closing date</p>
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />Clear filters
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-44 rounded-xl" />)}
        </div>
      ) : error ? (
        <Alert tone="error" title="Could not load opportunities" action={<Button size="sm" variant="danger" onClick={() => window.location.reload()}>Retry</Button>}>{error}</Alert>
      ) : visible.length > 0 ? (
        <>
          <ul className="space-y-3">
            {visible.map((item) => <li key={item.id}><OpportunityCard opportunity={item} /></li>)}
          </ul>
          <Pagination page={page} totalPages={totalPages} onChange={(next) => update({ page: next })} scrollTo={listTop} label="Opportunities pages" />
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            icon={opportunities.length ? Search : AlertCircle}
            title={opportunities.length ? 'No opportunities match your filters' : 'No opportunities listed yet'}
            description={opportunities.length ? 'Try a different type or clear your search.' : 'Check back soon — new listings are added regularly.'}
            action={opportunities.length ? <Button onClick={clearFilters}>Clear filters</Button> : null}
          />
        </div>
      )}

      <CtaBand
        className="mt-6"
        title="Plan accommodation and career together"
        description="Apply for accommodation while you track career opportunities."
        action={<Button to={isAuthenticated ? '/application' : '/register'} variant="inverse">Apply for accommodation</Button>}
      />
    </div>
  );
};

export default OpportunitiesPage;
