import { forwardRef, type ComponentPropsWithoutRef } from 'react';

const secondaryClasses = [
  'inline-flex min-h-control min-w-control items-center justify-center gap-2',
  'rounded-control border border-control-border bg-surface px-3 py-2',
  'font-academy text-label text-ink',
  'transition-colors duration-surface ease-academy motion-reduce:transition-none',
  'enabled:hover:border-primary enabled:hover:bg-surface-hover enabled:active:bg-selected',
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  'forced-colors:focus-visible:[outline-color:Highlight]',
  'disabled:cursor-not-allowed disabled:bg-disabled-surface disabled:text-ink-muted',
].join(' ');

type ButtonProps = ComponentPropsWithoutRef<'button'>;

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className = '', type = 'button', ...props },
  ref,
) {
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={`${secondaryClasses} ${className}`.trim()}
    />
  );
});

export default Button;
