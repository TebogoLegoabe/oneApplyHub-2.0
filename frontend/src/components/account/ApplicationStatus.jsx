import { ArrowRight, FileText } from 'lucide-react';
import { formatDate } from '../../utils/format';
import { Alert, Button, Skeleton, StatusBadge } from '../ui';

/**
 * The student's accommodation application at a glance: reference, overall status and the
 * status for each residence they chose, or a way to start one. Pass `useMyApplication()`'s state.
 */
const ApplicationStatus = ({ state }) => {
  const { loading, application, error } = state;
  if (loading) return <Skeleton className="h-24 rounded-lg" />;
  if (error) return <Alert tone="error">{error}</Alert>;

  if (!application) {
    return (
      <div>
        <p className="text-sm text-slate-600 dark:text-slate-300">You haven&apos;t applied for accommodation yet. Choose up to three residences in one application.</p>
        <Button to="/application" size="sm" className="mt-4 w-full">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />Start your application
        </Button>
      </div>
    );
  }

  return (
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
  );
};

export default ApplicationStatus;
