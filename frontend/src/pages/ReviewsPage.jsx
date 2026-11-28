import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, MessageSquare, Search, X } from 'lucide-react';
import { reviewsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useHelpfulVotes } from '../hooks/useHelpfulVotes';
import { PHOTOS } from '../constants/photos';
import { REVIEW_SORTS } from '../constants/reviews';
import ReviewCard from '../components/reviews/ReviewCard';
import ReviewsSummary from '../components/reviews/ReviewsSummary';
import { Alert, Button, CtaBand, EmptyState, Input, PageHeader, Select, Skeleton, useToast } from '../components/ui';

const PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 400;
const SORT_VALUES = REVIEW_SORTS.map(({ value }) => value);

const ReviewsPage = () => {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // The URL holds the filters, so shared links, refreshes and back/forward all keep them.
  const filters = useMemo(() => ({
    search: searchParams.get('q') || '',
    university: searchParams.get('university') || 'all',
    rating: searchParams.get('rating') || 'all',
    sort: SORT_VALUES.includes(searchParams.get('sort')) ? searchParams.get('sort') : 'newest',
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  }), [searchParams]);

  const update = useCallback((patch) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(patch).forEach(([key, value]) => {
        const isDefault = value === '' || value === 'all' || value == null
          || (key === 'sort' && value === 'newest') || (key === 'page' && Number(value) <= 1);
        if (isDefault) next.delete(key);
        else next.set(key, String(value));
      });
      // Any change other than paging starts again from the first page.
      if (!('page' in patch)) next.delete('page');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Search box: commits to the URL after a pause. It only takes the URL's value when that
  // really differs, so a trailing space the student is still typing isn't wiped.
  const [searchInput, setSearchInput] = useState(filters.search);
  const searchTimer = useRef(null);
  useEffect(() => {
    setSearchInput((current) => (current.trim() === filters.search ? current : filters.search));
  }, [filters.search]);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  const changeSearch = (value) => {
    setSearchInput(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => update({ q: value.trim() }), SEARCH_DEBOUNCE_MS);
  };

  const [data, setData] = useState({ reviews: [], total: 0, totalPages: 1, summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const fetchReviews = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const params = { page: filters.page, per_page: PER_PAGE, sort: filters.sort };
      if (filters.university !== 'all') params.university = filters.university;
      if (filters.rating !== 'all') params.min_rating = filters.rating;
      if (filters.search) params.search = filters.search;
      const response = await reviewsAPI.getAllReviews(params);
      if (requestId !== requestRef.current) return;
      const reviews = response.data.reviews || [];
      setData({
        reviews,
        total: response.data.total ?? reviews.length,
        totalPages: response.data.total_pages || 1,
        summary: response.data.summary || null,
      });
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err.response?.data?.error || 'We could not load reviews right now.');
      setData((previous) => ({ ...previous, reviews: [] }));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const onCounted = useCallback((reviewId, helpfulCount) => {
    setData((previous) => ({
      ...previous,
      reviews: previous.reviews.map((review) => (review.id === reviewId ? { ...review, helpful_count: helpfulCount } : review)),
    }));
  }, []);
  const onHelpfulError = useCallback((message) => toast.error(message), [toast]);
  const { markHelpful, hasMarked, isPending } = useHelpfulVotes({ isAuthenticated, onCounted, onError: onHelpfulError });

  const hasActiveFilters = filters.university !== 'all' || filters.rating !== 'all' || Boolean(filters.search);
  const clearFilters = () => {
    clearTimeout(searchTimer.current);
    setSearchInput('');
    update({ q: '', university: 'all', rating: 'all' });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        eyebrow="Student reviews"
        icon={MessageSquare}
        title="Accommodation reviews"
        description="Honest reviews from Wits, UJ and college students about safety, value, management, location and everyday life in each residence."
        image={PHOTOS.witsGreatHall}
        className="mb-4"
      />

      <ReviewsSummary summary={data.summary} loading={loading} />

      <section className="my-4 rounded-xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-4" aria-label="Filters">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <Input
            icon={Search}
            type="search"
            aria-label="Search reviews or properties"
            placeholder="Search reviews or residences"
            wrapperClassName="sm:col-span-2 lg:col-span-1"
            value={searchInput}
            onChange={(event) => changeSearch(event.target.value)}
          />
          <Select aria-label="University" value={filters.university} onChange={(event) => update({ university: event.target.value })}>
            <option value="all">All universities</option>
            <option value="wits">Wits students</option>
            <option value="uj">UJ students</option>
          </Select>
          <Select aria-label="Minimum rating" value={filters.rating} onChange={(event) => update({ rating: event.target.value })}>
            <option value="all">All ratings</option>
            <option value="4">4 stars and up</option>
            <option value="3">3 stars and up</option>
            <option value="2">2 stars and up</option>
            <option value="1">1 star and up</option>
          </Select>
          <Select icon={ArrowUpDown} aria-label="Sort reviews" value={filters.sort} onChange={(event) => update({ sort: event.target.value })} wrapperClassName="sm:col-span-2 lg:col-span-1">
            {REVIEW_SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
      </section>

      {error && (
        <Alert tone="error" className="mb-4" action={<Button size="sm" variant="danger" onClick={fetchReviews}>Retry</Button>}>{error}</Alert>
      )}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-950 dark:text-white sm:text-xl">Student reviews</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
            {loading ? 'Loading reviews…' : `${data.total} review${data.total === 1 ? '' : 's'} found`}
          </p>
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />Clear filters
          </Button>
        )}
      </div>

      {loading && !data.reviews.length ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-48 rounded-xl" />)}
        </div>
      ) : data.reviews.length > 0 ? (
        <ul className="space-y-3" aria-busy={loading}>
          {data.reviews.map((review) => (
            <li key={review.id}>
              <ReviewCard
                review={review}
                showProperty
                onHelpful={markHelpful}
                helpfulMarked={hasMarked(review.id)}
                helpfulPending={isPending(review.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            icon={Search}
            title="No reviews found"
            description={hasActiveFilters ? 'Try another search or fewer filters.' : 'Reviews will appear here once students share their experiences.'}
            action={hasActiveFilters ? <Button onClick={clearFilters}>Clear filters</Button> : <Button to="/properties" variant="secondary">Browse residences</Button>}
          />
        </div>
      )}

      {data.totalPages > 1 && (
        <nav className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row" aria-label="Pagination">
          <Button variant="secondary" onClick={() => update({ page: filters.page - 1 })} disabled={filters.page <= 1} className="w-full sm:w-auto">Previous</Button>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Page {filters.page} of {data.totalPages}</span>
          <Button variant="secondary" onClick={() => update({ page: filters.page + 1 })} disabled={filters.page >= data.totalPages} className="w-full sm:w-auto">Next</Button>
        </nav>
      )}

      <CtaBand
        className="mt-6"
        title="Lived in one of these residences?"
        description="Your review helps the next student choose well. Find your residence and share what it's really like."
        action={<Button to="/properties" variant="inverse">Find your residence</Button>}
      />
    </div>
  );
};

export default ReviewsPage;
