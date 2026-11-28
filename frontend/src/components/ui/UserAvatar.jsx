import { cn } from '../../utils/cn';

const SIZES = {
  sm: 'h-9 w-9 rounded-lg text-xs',
  md: 'h-11 w-11 rounded-lg text-sm',
  lg: 'h-24 w-24 rounded-2xl text-2xl',
};

export const initialsOf = (name) => (name || '').split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'S';

/** The student's photo, or their initials on the brand colour. Decorative: the name is shown beside it. */
const UserAvatar = ({ user, size = 'md', showStatus = false, className }) => (
  <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden bg-brand-600 font-bold text-white', SIZES[size] || SIZES.md, className)} aria-hidden="true">
    {user?.profile_picture_url ? (
      <img src={user.profile_picture_url} alt="" className="h-full w-full object-cover" />
    ) : (
      <span className="tracking-tight">{initialsOf(user?.name)}</span>
    )}
    {showStatus && (
      <span className={cn('absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900', user?.verified ? 'bg-emerald-500' : 'bg-gold-400')} />
    )}
  </span>
);

export default UserAvatar;
