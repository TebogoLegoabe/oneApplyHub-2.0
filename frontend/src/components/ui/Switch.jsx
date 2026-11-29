import { cn } from '../../utils/cn';

/**
 * An on/off switch (role="switch"). `label` names it for screen readers, so it can say which
 * row it belongs to; `children` is optional visible text beside it.
 */
const Switch = ({ checked, onChange, disabled = false, label, className, children }) => (
  <button
    type="button"
    role="switch"
    aria-checked={Boolean(checked)}
    aria-label={label}
    onClick={() => onChange?.(!checked)}
    disabled={disabled}
    className={cn(
      'group inline-flex items-center gap-2 rounded-full text-xs font-semibold focus:outline-none disabled:cursor-wait disabled:opacity-60',
      className,
    )}
  >
    <span
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-brand-500 group-focus-visible:ring-offset-2 dark:group-focus-visible:ring-offset-slate-900',
        checked ? 'bg-emerald-600' : 'bg-slate-500 dark:bg-slate-600',
      )}
      aria-hidden="true"
    >
      <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-0.5')} />
    </span>
    {children && <span aria-hidden="true">{children}</span>}
  </button>
);

export default Switch;
