import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, CalendarDays, Camera, CheckCircle2, Clock, FileText, GraduationCap, KeyRound, Lock, Mail,
  MessageSquare, PenLine, Shield, ThumbsUp, Trash2, UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applicationsAPI, reviewsAPI } from '../services/api';
import { FACULTY_OPTIONS, UNIVERSITY_LABELS, YEAR_OPTIONS } from '../constants/profile';
import { formatDate } from '../utils/format';
import { cn } from '../utils/cn';
import { ScoreBadge } from '../components/reviews/ReviewCard';
import { Alert, Badge, Button, Input, PageHeader, Select, Skeleton, StatusBadge, UserAvatar, useToast } from '../components/ui';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const READ_ONLY = 'cursor-default bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300';

const Section = ({ id, title, description, action, className, children }) => (
  <section className={cn('rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6', className)} aria-labelledby={id}>
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-bold text-slate-950 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

/** Keeps the list options valid even if a student's saved value predates them. */
const withCurrent = (options, current) => (current && !options.includes(current) ? [current, ...options] : options);

/* ------------------------------------------------------------------ photo + identity */

const IdentityCard = ({ user }) => {
  const { updateProfilePicture } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const memberSince = user?.created_at ? new Date(user.created_at).toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' }) : null;

  const savePhoto = async (value, successMessage) => {
    setSaving(true);
    const result = await updateProfilePicture(value);
    setSaving(false);
    if (result.success) toast.success(successMessage);
    else toast.error(result.error);
  };

  const onFile = (file) => {
    if (inputRef.current) inputRef.current.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) { toast.error('Use a JPG, PNG or WebP image.'); return; }
    if (file.size > MAX_PHOTO_BYTES) { toast.error('Your photo must be under 2 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => savePhoto(reader.result, 'Profile photo updated.');
    reader.onerror = () => toast.error('We could not read that image.');
    reader.readAsDataURL(file);
  };

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:p-6" aria-labelledby="identity-heading">
      <UserAvatar user={user} size="lg" />
      <div className="min-w-0 flex-1">
        <h2 id="identity-heading" className="truncate text-xl font-bold text-slate-950 dark:text-white">{user?.name}</h2>
        <p className="mt-0.5 break-all text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {user?.verified
            ? <Badge tone="success" icon={BadgeCheck}>Verified email</Badge>
            : <Badge tone="warning" icon={Mail}>Email not verified</Badge>}
          <Badge icon={GraduationCap}>{UNIVERSITY_LABELS[user?.university] || UNIVERSITY_LABELS.other}</Badge>
          {memberSince && <Badge icon={CalendarDays}>Member since {memberSince}</Badge>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
        <input ref={inputRef} type="file" accept={PHOTO_TYPES.join(',')} className="hidden" onChange={(event) => onFile(event.target.files?.[0])} tabIndex={-1} aria-hidden="true" />
        <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()} loading={saving}>
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />{user?.profile_picture_url ? 'Change photo' : 'Add a photo'}
        </Button>
        {user?.profile_picture_url && (
          <Button size="sm" variant="ghost" onClick={() => savePhoto(null, 'Profile photo removed.')} disabled={saving}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Remove photo
          </Button>
        )}
        <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:whitespace-nowrap">JPG, PNG or WebP, up to 2 MB.</p>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ personal details */

const DetailsForm = ({ user }) => {
  const { updateProfile } = useAuth();
  const toast = useToast();
  const initial = useMemo(() => ({ name: user?.name || '', year_of_study: user?.year_of_study || '', faculty: user?.faculty || '' }), [user]);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm(initial); }, [initial]);

  const dirty = Object.keys(initial).some((key) => form[key].trim() !== initial[key]);
  const set = (key) => (event) => { setForm((previous) => ({ ...previous, [key]: event.target.value })); setError(''); };

  const submit = async (event) => {
    event.preventDefault();
    const name = form.name.trim().replace(/\s+/g, ' ');
    if (name.length < 2) { setError('Enter your full name.'); return; }
    setSaving(true);
    const result = await updateProfile({ name, year_of_study: form.year_of_study, faculty: form.faculty });
    setSaving(false);
    if (result.success) toast.success('Your details are saved.');
    else setError(result.error);
  };

  return (
    <Section id="details-heading" title="Personal details" description="Shown on your reviews and used for your accommodation applications.">
      <form onSubmit={submit} noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full name" icon={UserRound} name="name" autoComplete="name" maxLength={100} required value={form.name} onChange={set('name')} error={error && error.toLowerCase().includes('name') ? error : undefined} wrapperClassName="sm:col-span-2" />
          <Input label="Email address" icon={Lock} value={user?.email || ''} readOnly className={READ_ONLY} hint="The email you sign in with." />
          <Input label="University" icon={GraduationCap} value={UNIVERSITY_LABELS[user?.university] || UNIVERSITY_LABELS.other} readOnly className={READ_ONLY} hint="Set from your student email address." />
          <Select label="Study level" name="year_of_study" value={form.year_of_study} onChange={set('year_of_study')}>
            <option value="">Not set</option>
            {withCurrent(YEAR_OPTIONS, initial.year_of_study).map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
          <Select label="Faculty or field" name="faculty" value={form.faculty} onChange={set('faculty')}>
            <option value="">Not set</option>
            {withCurrent(FACULTY_OPTIONS, initial.faculty).map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
        </div>
        {error && !error.toLowerCase().includes('name') && <Alert tone="error" className="mt-4">{error}</Alert>}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button type="submit" loading={saving} disabled={!dirty || saving}>Save changes</Button>
          {dirty && <Button variant="ghost" onClick={() => { setForm(initial); setError(''); }} disabled={saving}>Discard changes</Button>}
        </div>
      </form>
    </Section>
  );
};

/* ------------------------------------------------------------------ your reviews */

const YourReviews = () => {
  const [state, setState] = useState({ loading: true, stats: null, reviews: [], error: '' });

  useEffect(() => {
    let cancelled = false;
    reviewsAPI.getUserStats()
      .then((response) => { if (!cancelled) setState({ loading: false, stats: response.data.stats, reviews: response.data.recent_reviews || [], error: '' }); })
      .catch(() => { if (!cancelled) setState({ loading: false, stats: null, reviews: [], error: 'We could not load your reviews right now.' }); });
    return () => { cancelled = true; };
  }, []);

  const { loading, stats, reviews, error } = state;
  const tiles = [
    { label: 'Reviews written', value: stats?.reviewsCount ?? 0, icon: MessageSquare },
    { label: 'Average you gave', value: stats?.reviewsCount ? `${stats.avgRating} / 5` : '—', icon: CheckCircle2 },
    { label: 'Helpful votes received', value: stats?.helpfulVotes ?? 0, icon: ThumbsUp },
  ];

  return (
    <Section
      id="your-reviews-heading"
      title="Your reviews"
      description="Our team checks each review before it is published."
      action={<Button to="/properties" size="sm" variant="secondary"><PenLine className="h-3.5 w-3.5" aria-hidden="true" />Write a review</Button>}
    >
      {error && <Alert tone="error">{error}</Alert>}
      {!error && (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {tiles.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                <dt className="flex items-center gap-2 truncate text-xs text-slate-500 dark:text-slate-400">
                  <Icon className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />{label}
                </dt>
                <dd className="mt-1 text-lg font-bold text-slate-950 dark:text-white">{loading ? <Skeleton className="inline-block h-5 w-10" /> : value}</dd>
              </div>
            ))}
          </dl>

          {loading ? (
            <div className="mt-4 space-y-3" aria-hidden="true">{[0, 1].map((key) => <Skeleton key={key} className="h-20 rounded-lg" />)}</div>
          ) : reviews.length ? (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800" aria-label="Reviews you wrote">
              {reviews.map((review) => (
                <li key={review.id} className="flex gap-3 py-4 first:pt-2 last:pb-0" data-testid="my-review">
                  <ScoreBadge score={review.overall_rating} showWord={false} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link to={`/properties/${review.property_id}`} className="truncate text-sm font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">{review.property_name}</Link>
                      {review.approved
                        ? <Badge tone="success" size="sm" icon={CheckCircle2}>Published</Badge>
                        : <Badge tone="warning" size="sm" icon={Clock}>Awaiting approval</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{review.review_text}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(review.created_at)}{review.helpful_count ? ` · ${review.helpful_count} found it helpful` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">You haven&apos;t written a review yet</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Once you&apos;ve lived in a residence, your review helps the next student choose well.</p>
            </div>
          )}
        </>
      )}
    </Section>
  );
};

/* ------------------------------------------------------------------ password */

const PasswordForm = () => {
  const { changePassword } = useAuth();
  const toast = useToast();
  const empty = { current: '', next: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) => { setForm((previous) => ({ ...previous, [key]: event.target.value })); setError(''); };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.current) { setError('Enter your current password.'); return; }
    if (form.next.length < 8 || !/[A-Za-z]/.test(form.next) || !/\d/.test(form.next)) { setError('Your new password needs at least 8 characters, with a letter and a number.'); return; }
    if (form.next !== form.confirm) { setError('The new passwords don’t match.'); return; }
    if (form.next === form.current) { setError('Choose a password different from your current one.'); return; }
    setSaving(true);
    const result = await changePassword(form.current, form.next);
    setSaving(false);
    if (result.success) {
      setForm(empty);
      toast.success('Your password is updated.');
    } else {
      setError(result.error);
    }
  };

  return (
    <Section id="password-heading" title="Password" description="At least 8 characters, with a letter and a number.">
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Current password" icon={KeyRound} type="password" autoComplete="current-password" value={form.current} onChange={set('current')} wrapperClassName="sm:col-span-2" />
        <Input label="New password" icon={Lock} type="password" autoComplete="new-password" value={form.next} onChange={set('next')} />
        <Input label="Confirm new password" icon={Lock} type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
        {error && <Alert tone="error" className="sm:col-span-2">{error}</Alert>}
        <div className="sm:col-span-2">
          <Button type="submit" variant="dark" loading={saving}>Update password</Button>
        </div>
      </form>
    </Section>
  );
};

/* ------------------------------------------------------------------ side column */

const AccountSecurity = ({ user }) => {
  const { sendVerificationCode } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [sending, setSending] = useState(false);

  const verify = async () => {
    setSending(true);
    const result = await sendVerificationCode(user.email);
    setSending(false);
    if (result.success) navigate('/verify-email', { state: { email: user.email } });
    else toast.error(result.error);
  };

  return (
    <Section id="security-heading" title="Account security">
      <ul className="space-y-4">
        <li className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Email</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user?.verified ? 'Verified' : 'Not verified yet'}</p>
            </div>
          </div>
          {user?.verified
            ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            : <Button size="xs" variant="secondary" onClick={verify} loading={sending}>Verify email</Button>}
        </li>
        <li className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Two-factor sign-in</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user?.mfa_enabled ? 'On: a code from your app is needed to sign in' : 'Off: add a code from an authenticator app'}</p>
            </div>
          </div>
          <Button to="/mfa-setup" size="xs" variant="secondary">{user?.mfa_enabled ? 'Manage' : 'Turn on'}</Button>
        </li>
      </ul>
    </Section>
  );
};

const YourApplication = () => {
  const [state, setState] = useState({ loading: true, application: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    applicationsAPI.getMyAccommodation()
      .then((response) => { if (!cancelled) setState({ loading: false, application: response.data.application, error: '' }); })
      .catch(() => { if (!cancelled) setState({ loading: false, application: null, error: 'We could not load your application.' }); });
    return () => { cancelled = true; };
  }, []);

  const { loading, application, error } = state;
  return (
    <Section id="application-heading" title="Your application">
      {loading ? (
        <Skeleton className="h-24 rounded-lg" />
      ) : error ? (
        <Alert tone="error">{error}</Alert>
      ) : application ? (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-sm font-bold text-slate-950 dark:text-white">{application.reference}</p>
            <StatusBadge status={application.overall_status} />
          </div>
          {application.submitted_at && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Submitted {formatDate(application.submitted_at)}</p>}
          {application.properties?.length > 0 && (
            <ul className="mt-3 space-y-2">
              {application.properties.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-slate-700 dark:text-slate-200">{item.property_name}</span>
                  <StatusBadge status={item.status} className="shrink-0" />
                </li>
              ))}
            </ul>
          )}
          <Button to="/application?type=accommodation" variant="secondary" size="sm" className="mt-4 w-full">
            View application<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-300">You haven&apos;t applied for accommodation yet. Choose up to three residences in one application.</p>
          <Button to="/application" size="sm" className="mt-4 w-full">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />Start your application
          </Button>
        </div>
      )}
    </Section>
  );
};

/* ------------------------------------------------------------------ page */

const ProfilePage = () => {
  const { user } = useAuth();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        eyebrow="Account"
        icon={UserRound}
        title="Your profile"
        description="Your details, your reviews and how your account is protected."
        className="mb-5"
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <IdentityCard user={user} />
          <DetailsForm user={user} />
          <YourReviews />
          <PasswordForm />
        </div>
        <div className="space-y-5">
          <AccountSecurity user={user} />
          <YourApplication />
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
