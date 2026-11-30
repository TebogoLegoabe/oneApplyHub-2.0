import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Building2, CalendarDays, CheckCircle2, Circle, Clock, ExternalLink, FileText, MapPin, MessageSquare,
  Star, ThumbsUp, TrendingUp,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { bursariesAPI, opportunitiesAPI, propertiesAPI, reviewsAPI } from '../services/api';
import { useMyApplication } from '../hooks/useMyApplication';
import { CAMPUS_BY_ID, CAMPUS_GROUPS } from '../constants/campuses';
import { formatDate } from '../utils/format';
import { byDeadline, daysUntil } from '../utils/deadlines';
import { cn } from '../utils/cn';
import ApplicationStatus from '../components/account/ApplicationStatus';
import MapResultCard from '../components/property/MapResultCard';
import { DeadlineChip } from '../components/OpportunityCard';
import { Alert, Button, Card, CardHeader, CtaBand, EmptyState, PageHeader, Select, Skeleton, useToast } from '../components/ui';

// Brand blue (brand-600): one hue for every bar, matching the other dashboard chart.
const BAR_COLOR = '#0b66d6';
const CAMPUS_KEY = 'oah_dashboard_campus';
const DEFAULT_CAMPUS = { wits: 'wits-main', uj: 'uj-apk' };
const HOW_APPLYING_WORKS = [
  { title: 'Choose up to three residences', text: 'Search and pick the ones you would like to live in.' },
  { title: 'Add your details and documents', text: 'Documents can be uploaded now or after you submit.' },
  { title: 'Track each residence’s decision', text: 'Every residence you chose gets its own status here.' },
];

const readCampus = (user) => {
  try {
    const saved = localStorage.getItem(CAMPUS_KEY);
    if (saved && CAMPUS_BY_ID[saved]) return saved;
  } catch {
    // Storage can be unavailable (private mode); fall back to the student's university.
  }
  return DEFAULT_CAMPUS[user?.university] || 'wits-main';
};

const Panel = ({ id, title, description, action, className, children }) => (
  <section className={cn('rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900', className)} aria-labelledby={id}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-bold text-slate-950 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

/** A link title ending in an external-link icon that never wraps onto a line of its own. */
const ExternalTitle = ({ text }) => {
  const words = String(text || '').trim().split(/\s+/);
  const last = words.pop();
  return (
    <>
      {words.length > 0 && `${words.join(' ')} `}
      <span className="whitespace-nowrap">
        {last}<ExternalLink className="ml-1 inline h-3 w-3 align-baseline text-slate-400" aria-hidden="true" />
      </span>
    </>
  );
};

const ChartTooltip = ({ active, payload, render }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="max-w-[220px] rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white shadow-xl">
      {render(payload[0])}
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, sub, tone, loading }) => (
  <Card padded={false} className="p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          {loading ? <Skeleton className="inline-block h-7 w-16" /> : value}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{sub}</p>
      </div>
      {/* Two cards share a phone's width, so the icon only shows from tablet size up. */}
      <span className={cn('hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex', tone)}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    </div>
  </Card>
);

/* ------------------------------------------------------------------ next steps */

const NextSteps = ({ steps }) => {
  const done = steps.filter((step) => step.done).length;
  const percent = Math.round((done / steps.length) * 100);
  return (
    <Panel id="next-steps-heading" title="Your next steps" description={`${done} of ${steps.length} done`} className="lg:col-span-2">
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Next steps completed">
        <div className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-400" style={{ width: `${percent}%` }} />
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {steps.map(({ key, title, text, done: complete, loading, action }) => (
          <li key={key} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0" data-testid="next-step">
            {complete
              ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 dark:text-slate-600" aria-hidden="true" />}
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-semibold', complete ? 'text-slate-500 line-through decoration-slate-300 dark:text-slate-400' : 'text-slate-950 dark:text-white')}>
                {title}<span className="sr-only">{complete ? ' (done)' : ' (to do)'}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{text}</p>
            </div>
            {!complete && !loading && action && (
              action.to
                ? <Button to={action.to} size="xs" variant="secondary" className="shrink-0">{action.label}</Button>
                : <Button onClick={action.onClick} size="xs" variant="secondary" loading={action.busy} className="shrink-0">{action.label}</Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
};

/* ------------------------------------------------------------------ page */

const DashboardPage = () => {
  const { user, sendVerificationCode } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const toast = useToast();
  const application = useMyApplication();

  const [insights, setInsights] = useState({ loading: true, data: null, error: null });
  const [myReviewCount, setMyReviewCount] = useState({ loading: true, count: 0 });
  const [deadlines, setDeadlines] = useState({ loading: true, items: [] });
  const [campusId, setCampusId] = useState(() => readCampus(user));
  const [nearby, setNearby] = useState({ loading: true, items: [] });
  const [verifying, setVerifying] = useState(false);

  const fetchInsights = useCallback(async () => {
    setInsights((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const response = await reviewsAPI.getDashboardStats();
      setInsights({ loading: false, data: response.data, error: null });
    } catch {
      setInsights({ loading: false, data: null, error: 'We could not load the community insights.' });
    }
  }, []);

  useEffect(() => { fetchInsights(); }, [fetchInsights]);

  useEffect(() => {
    let cancelled = false;
    reviewsAPI.getUserStats()
      .then((response) => { if (!cancelled) setMyReviewCount({ loading: false, count: response.data.stats?.reviewsCount || 0 }); })
      .catch(() => { if (!cancelled) setMyReviewCount({ loading: false, count: 0 }); });
    // Bursaries, internships and graduate programmes that are still open, soonest deadline first.
    Promise.all([bursariesAPI.getBursaries().catch(() => null), opportunitiesAPI.getAllOpportunities().catch(() => null)])
      .then(([bursaries, opportunities]) => {
        if (cancelled) return;
        const items = [
          ...(bursaries?.data?.bursaries || []).map((item) => ({
            id: `bursary-${item.id}`, title: item.title, provider: item.provider, deadline: item.deadline, kind: 'Bursary',
            url: item.applicationUrl || item.application_url,
          })),
          ...(opportunities || []).map((item) => ({
            id: `opportunity-${item.id}`, title: item.title, provider: item.provider, deadline: item.deadline,
            kind: item.opportunity_type === 'graduate' ? 'Graduate programme' : 'Internship', url: item.application_url,
          })),
        ]
          .filter((item) => Number.isFinite(daysUntil(item.deadline)) && daysUntil(item.deadline) >= 0)
          .sort(byDeadline)
          .slice(0, 5);
        setDeadlines({ loading: false, items });
      });
    return () => { cancelled = true; };
  }, []);

  const campus = CAMPUS_BY_ID[campusId] || CAMPUS_BY_ID['wits-main'];
  useEffect(() => {
    let cancelled = false;
    setNearby((previous) => ({ ...previous, loading: true }));
    propertiesAPI.getProperties({ near_lat: campus.lat.toFixed(6), near_lng: campus.lng.toFixed(6), sort: 'distance', per_page: 4 })
      .then((response) => { if (!cancelled) setNearby({ loading: false, items: response.data.properties || [] }); })
      .catch(() => { if (!cancelled) setNearby({ loading: false, items: [] }); });
    return () => { cancelled = true; };
  }, [campus]);

  const chooseCampus = (id) => {
    setCampusId(id);
    try { localStorage.setItem(CAMPUS_KEY, id); } catch { /* per-device convenience only */ }
  };

  const verifyEmail = async () => {
    setVerifying(true);
    const result = await sendVerificationCode(user.email);
    setVerifying(false);
    if (result.success) navigate('/verify-email', { state: { email: user.email } });
    else toast.error(result.error);
  };

  const steps = [
    { key: 'verify', title: 'Verify your email', text: 'So we can send you application updates.', done: Boolean(user?.verified), action: { label: 'Verify email', onClick: verifyEmail, busy: verifying } },
    { key: 'profile', title: 'Complete your profile', text: 'Add your study level and faculty.', done: Boolean(user?.year_of_study && user?.faculty), action: { label: 'Update profile', to: '/profile' } },
    { key: 'apply', title: 'Apply for accommodation', text: 'One application for up to three residences.', done: Boolean(application.application), loading: application.loading, action: { label: 'Start application', to: '/application' } },
    { key: 'mfa', title: 'Protect your account', text: 'Turn on two-factor sign-in with an authenticator app.', done: Boolean(user?.mfa_enabled), action: { label: 'Turn on', to: '/mfa-setup' } },
    { key: 'review', title: 'Review a residence you know', text: 'Your review helps the next student choose well.', done: myReviewCount.count > 0, loading: myReviewCount.loading, action: { label: 'Write a review', to: '/properties' } },
  ];

  const origin = useMemo(() => ({ kind: 'campus', id: campus.id, lat: campus.lat, lng: campus.lng, short: campus.short, label: campus.short }), [campus]);
  const firstName = user?.name?.split(' ')[0] || 'Student';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const cursorFill = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)';
  const today = new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const { data, loading } = insights;
  const overview = data?.overview || {};
  const hasRatingData = data?.rating_distribution?.some((item) => item.count > 0);
  const stats = [
    { icon: Building2, label: 'Properties', value: overview.total_properties ?? 0, sub: 'Approved listings', tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
    { icon: MessageSquare, label: 'Reviews', value: overview.total_reviews ?? 0, sub: 'Published reviews', tone: 'bg-gold-50 text-gold-600 dark:bg-gold-500/10 dark:text-gold-300' },
    { icon: Star, label: 'Average rating', value: overview.avg_rating > 0 ? `${overview.avg_rating} / 5` : '—', sub: 'Platform average', tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300' },
    { icon: ThumbsUp, label: 'Recommend', value: overview.recommend_pct > 0 ? `${overview.recommend_pct}%` : '—', sub: 'Of reviewers', tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        eyebrow="Student dashboard"
        title={`Welcome back, ${firstName}`}
        description="Your next steps, residences near your campus and funding that's closing soon."
        action={(
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="whitespace-nowrap">{today}</span>
          </p>
        )}
        className="mb-5"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <NextSteps steps={steps} />
        <Panel id="dashboard-application-heading" title="Your application">
          <ApplicationStatus state={application} />
          {!application.loading && !application.error && !application.application && (
            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">How applying works</h3>
              <ol className="mt-3 space-y-3">
                {HOW_APPLYING_WORKS.map(({ title, text }, index) => (
                  <li key={title} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200" aria-hidden="true">{index + 1}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-950 dark:text-white">{title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          id="nearby-heading"
          title={`Residences near ${campus.short}`}
          description="Closest first, with the walking time to your campus."
          className="lg:col-span-2"
          action={(
            <Select aria-label="Your campus or college" value={campus.id} onChange={(event) => chooseCampus(event.target.value)} wrapperClassName="w-full sm:w-64">
              {CAMPUS_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </optgroup>
              ))}
            </Select>
          )}
        >
          {nearby.loading && !nearby.items.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[7.5rem] rounded-xl" />)}
            </div>
          ) : nearby.items.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={`Residences near ${campus.short}`}>
              {nearby.items.map((property) => <li key={property.id}><MapResultCard property={property} origin={origin} /></li>)}
            </ul>
          ) : (
            <EmptyState compact icon={MapPin} title="No residences found" description="Try another campus or browse every residence." />
          )}
          <Link
            to={`/properties?near=${campus.id}${campus.university ? `&university=${campus.university}` : ''}&sort=distance`}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            See every residence near {campus.short}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Panel>

        <Panel id="closing-soon-heading" title="Closing soon" description="Bursaries and programmes you can still apply for.">
          {deadlines.loading ? (
            <div className="space-y-3" aria-hidden="true">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-12 rounded-lg" />)}</div>
          ) : deadlines.items.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800" data-testid="closing-soon">
              {deadlines.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="line-clamp-2 text-sm font-semibold text-slate-950 underline-offset-2 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300">
                      <ExternalTitle text={item.title} />
                      <span className="sr-only"> (opens the provider&apos;s website)</span>
                    </a>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{item.kind} · {item.provider}</p>
                  </div>
                  <DeadlineChip days={daysUntil(item.deadline)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">Nothing is closing soon. New opportunities are added regularly.</p>
          )}
          <Link to="/bursaries" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">
            Browse all opportunities<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Panel>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold text-slate-950 dark:text-white">Across oneApplyHub</h2>

      {insights.error && (
        <Alert tone="error" className="mb-4" action={<Button size="sm" variant="danger" onClick={fetchInsights}>Retry</Button>}>{insights.error}</Alert>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.label} {...stat} loading={loading} />)}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3" padded={false}>
          <div className="p-5">
            <CardHeader
              icon={TrendingUp}
              title="Most reviewed properties"
              description="Properties with the highest feedback volume."
              action={<Button to="/properties" variant="ghost" size="sm" className="hidden sm:inline-flex">Browse</Button>}
              className="mb-4"
            />
            {loading ? (
              <Skeleton className="h-60" />
            ) : !data?.top_properties?.length ? (
              <EmptyState compact icon={Building2} title="No review data yet" description="Insights will appear once reviews are approved." />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={data.top_properties} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fill: axisColor, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: cursorFill }}
                    content={<ChartTooltip render={({ payload }) => (
                      <>
                        <p className="mb-1 font-semibold leading-snug">{payload.name}</p>
                        <p>Average rating: {payload.avg_rating} ★</p>
                        <p>{payload.review_count} review{payload.review_count !== 1 ? 's' : ''}</p>
                      </>
                    )} />}
                  />
                  <Bar dataKey="review_count" radius={[0, 4, 4, 0]} maxBarSize={20} fill={BAR_COLOR} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="xl:col-span-2" padded={false}>
          <div className="p-5">
            <CardHeader icon={Star} title="Rating distribution" description="Approved review scores." className="mb-4" />
            {loading ? (
              <Skeleton className="h-60" />
            ) : !hasRatingData ? (
              <EmptyState compact icon={Star} title="No ratings yet" description="Rating stats will appear after reviews are approved." />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={data.rating_distribution} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barCategoryGap="30%">
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: cursorFill }}
                    content={<ChartTooltip render={({ payload, value }) => (
                      <>
                        <p className="font-semibold">{payload.label}</p>
                        <p>{value} review{value !== 1 ? 's' : ''}</p>
                      </>
                    )} />}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40} fill={BAR_COLOR} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden" padded={false}>
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <CardHeader
            icon={MessageSquare}
            title="Recent reviews"
            description="Latest approved feedback from students."
            action={<Button to="/reviews" variant="ghost" size="sm">See all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>}
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-32" />)}
          </div>
        ) : !data?.recent_reviews?.length ? (
          <EmptyState
            icon={MessageSquare}
            title="No reviews yet"
            description="Be the first to share your accommodation experience."
            action={<Button to="/properties" size="sm">Browse properties <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.recent_reviews.slice(0, 3).map((review) => (
              <article key={review.id} className="flex flex-col rounded-xl border border-slate-200 p-4 transition-colors hover:border-brand-300 dark:border-slate-800 dark:hover:border-brand-700">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <Link to={`/properties/${review.property_id}`} className="line-clamp-1 text-sm font-semibold leading-snug text-brand-700 transition-colors hover:text-brand-800 dark:text-brand-300">
                    {review.property_name}
                  </Link>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-gold-50 px-2 py-1 text-xs font-bold text-slate-700 dark:bg-gold-500/10 dark:text-slate-200">
                    <Star className="h-3 w-3 fill-gold-500 text-gold-500" aria-hidden="true" />{review.overall_rating}
                  </span>
                </div>
                <p className="mb-4 line-clamp-3 flex-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{review.review_text}</p>
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <CalendarDays className="h-3 w-3" aria-hidden="true" />{formatDate(review.created_at)}
                  </span>
                  {review.recommend && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />Recommends
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <CtaBand
        className="mt-4"
        title="Share your accommodation experience"
        description="Your review helps other students make better accommodation decisions."
        action={(
          <Button to="/properties" variant="inverse">
            <FileText className="h-4 w-4" aria-hidden="true" />Write a review
          </Button>
        )}
      />
    </div>
  );
};

export default DashboardPage;
