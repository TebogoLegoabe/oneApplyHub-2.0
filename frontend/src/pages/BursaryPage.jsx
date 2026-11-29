import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Search, ExternalLink, BookOpen, Award, CheckCircle2, CalendarClock, Cpu, HeartPulse, Briefcase, Scale, FlaskConical,
  HardHat, GraduationCap, Calculator, Globe, ChevronDown, ChevronUp, Target, Bookmark, ArrowUpDown, X, AlertCircle,
  FileCheck2, Layers,
} from 'lucide-react';
import { bursariesAPI, opportunitiesAPI } from '../services/api';
import OpportunityCard, { DeadlineChip } from '../components/OpportunityCard';
import { Alert, Badge, Button, Chip, CtaBand, EmptyState, Input, PageHeader, Pagination, Select, Skeleton, paginate } from '../components/ui';
import { useDebouncedSearch, useQueryFilters } from '../hooks/useQueryFilters';
import { PHOTOS } from '../constants/photos';
import { byDeadline, daysUntil, deadlineState, formatDeadline, isOpen } from '../utils/deadlines';
import { cn } from '../utils/cn';

const PER_PAGE = 10;

const FIELDS = [
  { value: 'all', label: 'All fields', icon: Layers },
  { value: 'engineering', label: 'Engineering', icon: HardHat },
  { value: 'it', label: 'IT & Computer Science', icon: Cpu },
  { value: 'health', label: 'Health & Medical', icon: HeartPulse },
  { value: 'business', label: 'Business & Finance', icon: Briefcase },
  { value: 'accounting', label: 'Accounting', icon: Calculator },
  { value: 'education', label: 'Education & Teaching', icon: GraduationCap },
  { value: 'law', label: 'Law', icon: Scale },
  { value: 'sciences', label: 'Natural Sciences', icon: FlaskConical },
  { value: 'general', label: 'General / All fields', icon: Globe },
];

const TABS = [
  { id: 'bursaries', title: 'Bursaries', text: 'Funding for tuition, books, accommodation, and living costs.', icon: Award },
  { id: 'internships', title: 'Internships', text: 'Vacation work and practical experience opportunities.', icon: Briefcase },
  { id: 'graduate', title: 'Graduate roles', text: 'Entry-level programmes for final-year students and graduates.', icon: GraduationCap },
  { id: 'competitions', title: 'Competitions', text: 'Hackathons, case challenges, and innovation programmes.', icon: Target, comingSoon: true },
];
const TAB_IDS = TABS.filter((tab) => !tab.comingSoon).map((tab) => tab.id);

const STATUS_OPTIONS = [
  { value: 'all', label: 'Any deadline' },
  { value: 'open', label: 'Open now' },
  { value: 'closing-soon', label: 'Closing within 30 days' },
  { value: 'closed', label: 'Closed' },
];

// Every sort keeps what a student can still apply for ahead of closed opportunities.
const openFirst = (a, b) => Number(isOpen(b)) - Number(isOpen(a));
const SORTS = [
  { value: 'deadline', label: 'Closing soonest', compare: byDeadline },
  { value: 'value', label: 'Highest value', compare: (a, b) => openFirst(a, b) || (b.amountValue || 0) - (a.amountValue || 0) || byDeadline(a, b), bursariesOnly: true },
  { value: 'title', label: 'Name A–Z', compare: (a, b) => openFirst(a, b) || String(a.title).localeCompare(String(b.title)) },
];

const STUDY_LEVELS = [
  { value: 'undergraduate', label: 'Undergraduate' },
  { value: 'honours', label: 'Honours' },
  { value: 'masters', label: 'Masters' },
  { value: 'phd', label: 'PhD' },
];
const LEVEL_LABELS = Object.fromEntries(STUDY_LEVELS.map(({ value, label }) => [value, label]));

const DEFAULTS = { tab: 'bursaries', q: '', field: 'all', funder: 'all', level: 'all', status: 'all', sort: 'deadline', page: '1' };

const CHECKLIST = [
  { icon: Bookmark, title: 'Shortlist early', text: 'Keep a list of bursaries and their deadlines in one place.' },
  { icon: FileCheck2, title: 'Prepare documents', text: 'Have your ID, transcript, proof of registration, and CV ready.' },
  { icon: CalendarClock, title: 'Apply ahead of time', text: 'Corporate bursaries often close months before funding starts.' },
];

const matchesStatus = (item, status) => {
  if (status === 'all') return true;
  const state = deadlineState(item);
  if (status === 'closed' || status === 'expired') return state === 'closed';
  if (status === 'closing-soon') return state === 'closing-soon';
  return state !== 'closed'; // open now: open, closing soon, or no fixed date
};

const FieldIcon = ({ field, className = 'h-5 w-5' }) => {
  const match = FIELDS.find((item) => item.value === field);
  const Icon = match?.icon || BookOpen;
  return <Icon className={className} aria-hidden="true" />;
};

const BursaryCard = ({ bursary }) => {
  const [expanded, setExpanded] = useState(false);
  const days = daysUntil(bursary.deadline);
  const expired = days < 0;
  const fieldLabel = FIELDS.find((item) => item.value === bursary.field)?.label || bursary.field;
  const requirements = Array.isArray(bursary.requirements) ? bursary.requirements : [];
  const levels = Array.isArray(bursary.level) ? bursary.level : [];

  return (
    <article
      className={cn(
        'rounded-xl border border-slate-200 p-5 shadow-card transition-colors hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 sm:p-6',
        expired ? 'bg-slate-50 dark:bg-slate-900/60' : 'bg-white dark:bg-slate-900',
      )}
      data-testid="opportunity-item"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
            <FieldIcon field={bursary.field} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold leading-snug text-slate-950 dark:text-white sm:text-base">{bursary.title}</h3>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{bursary.provider}</p>
          </div>
        </div>
        <DeadlineChip days={days} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {fieldLabel && <Badge tone="brand" size="sm">{fieldLabel}</Badge>}
        {bursary.funder && <Badge size="sm" className="capitalize">{bursary.funder}</Badge>}
        {levels.map((level) => <Badge key={level} size="sm">{LEVEL_LABELS[level] || level}</Badge>)}
      </div>

      {bursary.amount && <p className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">{bursary.amount}</p>}
      {bursary.description && <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{bursary.description}</p>}

      {requirements.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((previous) => !previous)}
            aria-expanded={expanded}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 transition-colors hover:text-brand-800 dark:text-brand-300"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
            {expanded ? 'Hide requirements' : `View requirements (${requirements.length})`}
          </button>
          {expanded && (
            <ul className="mt-3 flex flex-wrap gap-1.5 animate-fade-in">
              {requirements.map((requirement) => (
                <li key={requirement} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />{requirement}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">Deadline: <span className="font-medium text-slate-700 dark:text-slate-200">{formatDeadline(bursary.deadline)}</span></p>
        <Button href={bursary.applicationUrl || bursary.application_url} target="_blank" rel="noopener noreferrer" size="sm" variant={expired ? 'secondary' : 'primary'}>
          {expired ? 'View details' : 'Apply now'}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
};

const BursaryPage = () => {
  const { isAuthenticated } = useAuth();
  const [filters, update] = useQueryFilters(DEFAULTS);
  const [bursaries, setBursaries] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const listTop = useRef(null);
  const [searchDraft, changeSearch, resetSearch] = useDebouncedSearch(filters.q, (value) => update({ q: value }));

  const activeTab = TAB_IDS.includes(filters.tab) ? filters.tab : 'bursaries';
  const isBursaryTab = activeTab === 'bursaries';
  const sorts = SORTS.filter((sort) => isBursaryTab || !sort.bursariesOnly);
  const sort = sorts.find((item) => item.value === filters.sort) || sorts[0];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    // Each feed fails independently so one outage never blanks the whole hub.
    Promise.all([
      bursariesAPI.getBursaries().catch(() => null),
      opportunitiesAPI.getAllOpportunities().catch(() => null),
    ])
      .then(([bursariesResponse, opportunityList]) => {
        if (cancelled) return;
        setBursaries(bursariesResponse?.data?.bursaries || []);
        setOpportunities(opportunityList || []);
        if (!bursariesResponse && !opportunityList) setError('We could not load opportunities right now. Please try again later.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const currentItems = useMemo(() => {
    if (isBursaryTab) return bursaries;
    const type = activeTab === 'internships' ? 'internship' : 'graduate';
    return opportunities.filter((item) => item.opportunity_type === type);
  }, [activeTab, isBursaryTab, bursaries, opportunities]);

  const filtered = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return currentItems
      .filter((item) => {
        if (isBursaryTab) {
          if (filters.field !== 'all' && item.field !== filters.field) return false;
          if (filters.funder !== 'all' && item.funder !== filters.funder) return false;
          if (filters.level !== 'all' && !(item.level || []).includes(filters.level)) return false;
        }
        if (!matchesStatus(item, filters.status)) return false;
        if (query && ![item.title, item.provider, item.field, item.description, item.location].some((value) => value && String(value).toLowerCase().includes(query))) return false;
        return true;
      })
      .sort(sort.compare);
  }, [currentItems, filters, isBursaryTab, sort]);

  const { pageItems: visible, page, totalPages } = paginate(filtered, Number(filters.page) || 1, PER_PAGE);

  const openCount = currentItems.filter((item) => matchesStatus(item, 'open')).length;
  const urgentCount = currentItems.filter((item) => matchesStatus(item, 'closing-soon')).length;
  const closedCount = currentItems.length - openCount;
  const hasActiveFilters = filters.field !== 'all' || filters.funder !== 'all' || filters.level !== 'all' || filters.status !== 'all' || Boolean(filters.q);
  const activeTabMeta = TABS.find((tab) => tab.id === activeTab);
  const listTitle = isBursaryTab
    ? (filters.field !== 'all' ? FIELDS.find((item) => item.value === filters.field)?.label : 'All bursaries')
    : activeTabMeta?.title;

  const clearFilters = () => {
    resetSearch();
    update({ q: '', field: 'all', funder: 'all', level: 'all', status: 'all' });
  };
  const switchTab = (id) => {
    resetSearch();
    update({ tab: id, q: '', field: 'all', funder: 'all', level: 'all', status: 'all', sort: 'deadline' });
  };

  const STAT_TILES = [
    { value: filtered.length, label: 'Matching' },
    { value: openCount, label: 'Open now', status: 'open' },
    { value: urgentCount, label: 'Closing within 30 days', status: 'closing-soon' },
    { value: currentItems.length, label: 'Total listed' },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        eyebrow="Opportunities Hub"
        icon={Award}
        title="Student opportunities"
        description="Bursaries, internships, and graduate programmes in one place, with the ones you can still apply for first. Competitions are coming soon."
        image={PHOTOS.witsLibraryLawns}
        className="mb-4"
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" role="tablist" aria-label="Opportunity type">
        {TABS.map(({ id, title, text, icon: Icon, comingSoon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={comingSoon}
              onClick={() => switchTab(id)}
              className={cn(
                'rounded-xl border p-4 text-left shadow-card transition-colors',
                active
                  ? 'border-brand-600 bg-brand-50 ring-1 ring-inset ring-brand-600 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
                comingSoon && 'cursor-not-allowed opacity-60',
                !comingSoon && !active && 'hover:border-slate-300 dark:hover:border-slate-700',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span className={cn('flex h-10 w-10 items-center justify-center rounded-lg', active ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {comingSoon ? <Badge size="sm">Coming soon</Badge> : active && <Badge tone="brand" size="sm">Viewing</Badge>}
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{text}</p>
            </button>
          );
        })}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STAT_TILES.map(({ value, label, status }) => {
          const clickable = Boolean(status);
          const active = clickable && filters.status === status;
          const Tag = clickable ? 'button' : 'div';
          return (
            <Tag
              key={label}
              type={clickable ? 'button' : undefined}
              aria-pressed={clickable ? active : undefined}
              onClick={clickable ? () => update({ status: active ? 'all' : status }) : undefined}
              className={cn(
                'rounded-xl border p-4 text-left shadow-card transition-colors',
                active ? 'border-brand-300 bg-brand-50 dark:border-brand-700 dark:bg-brand-500/10' : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
                clickable && 'cursor-pointer hover:border-brand-300 dark:hover:border-brand-700',
              )}
            >
              <p className="text-xl font-bold leading-none text-slate-950 dark:text-white">{loading ? <Skeleton className="inline-block h-5 w-8" /> : value}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </Tag>
          );
        })}
      </div>

      {isBursaryTab && (
        <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900" aria-label="Filter by field of study">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Field of study</p>
          <div className="flex flex-wrap gap-2">
            {FIELDS.map(({ value, label, icon }) => (
              <Chip key={value} icon={icon} active={filters.field === value} onClick={() => update({ field: value })}>{label}</Chip>
            ))}
          </div>
        </section>
      )}

      <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900" aria-label="Search and filters">
        {/* Four filters need a row of their own below the search to stay readable beside the sidebar. */}
        <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', isBursaryTab ? 'xl:grid-cols-4' : 'xl:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]')}>
          <Input
            icon={Search}
            type="search"
            aria-label="Search opportunities or providers"
            placeholder="Search opportunities or providers"
            wrapperClassName={cn('sm:col-span-2', isBursaryTab ? 'xl:col-span-4' : 'xl:col-span-1')}
            value={searchDraft}
            onChange={(event) => changeSearch(event.target.value)}
          />
          <Select aria-label="Deadline status" value={filters.status === 'expired' ? 'closed' : filters.status} onChange={(event) => update({ status: event.target.value })}>
            {STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
          {isBursaryTab && (
            <>
              <Select aria-label="Funder type" value={filters.funder} onChange={(event) => update({ funder: event.target.value })}>
                <option value="all">All funders</option>
                <option value="government">Government</option>
                <option value="corporate">Corporate</option>
                <option value="private">Private foundation</option>
                <option value="professional">Professional body</option>
                <option value="international">International</option>
              </Select>
              <Select aria-label="Study level" value={filters.level} onChange={(event) => update({ level: event.target.value })}>
                <option value="all">All study levels</option>
                {STUDY_LEVELS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </>
          )}
          <Select icon={ArrowUpDown} aria-label="Sort opportunities" value={sort.value} onChange={(event) => update({ sort: event.target.value })}>
            {sorts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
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
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Open opportunities first{closedCount > 0 && filters.status === 'all' ? ` · ${closedCount} closed ${closedCount === 1 ? 'one is' : 'ones are'} listed last` : ''}
          </p>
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
            {visible.map((item) => (
              <li key={`${activeTab}-${item.id}`}>{isBursaryTab ? <BursaryCard bursary={item} /> : <OpportunityCard opportunity={item} />}</li>
            ))}
          </ul>
          <Pagination page={page} totalPages={totalPages} onChange={(next) => update({ page: next })} scrollTo={listTop} label="Opportunities pages" />
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            icon={currentItems.length ? Search : AlertCircle}
            title={currentItems.length ? 'No opportunities match your filters' : `No ${activeTabMeta?.title?.toLowerCase() || 'opportunities'} listed yet`}
            description={currentItems.length ? 'Try a different field, deadline status, or clear your filters.' : 'Check back soon — new listings are added regularly.'}
            action={currentItems.length ? <Button onClick={clearFilters}>Clear filters</Button> : null}
          />
        </div>
      )}

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6" aria-labelledby="checklist-heading">
        <h3 id="checklist-heading" className="mb-4 text-sm font-bold text-slate-950 dark:text-white">Application checklist</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CHECKLIST.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h4 className="text-sm font-semibold text-slate-950 dark:text-white">{title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <CtaBand
        className="mt-6"
        title="Plan accommodation and funding together"
        description="Apply for accommodation while you track funding opportunities."
        action={<Button to={isAuthenticated ? '/application' : '/register'} variant="inverse">Apply for accommodation</Button>}
      />
    </div>
  );
};

export default BursaryPage;
