import { forwardRef, type ComponentPropsWithoutRef } from 'react';

const baseClasses = [
  'inline-flex min-h-control min-w-control items-center justify-center gap-2',
  'academy-focus rounded-control border py-2 font-academy text-label',
  'transition-colors duration-surface ease-academy motion-reduce:transition-none',
  'disabled:cursor-not-allowed disabled:border-control-border disabled:bg-disabled-surface disabled:text-ink-muted',
].join(' ');

const variants = {
  primary: 'border-primary bg-primary px-3 text-on-primary enabled:hover:border-primary-hover enabled:hover:bg-primary-hover enabled:active:bg-primary-active',
  secondary: 'border-control-border bg-surface px-3 text-ink enabled:hover:border-primary enabled:hover:bg-surface-hover enabled:active:bg-selected',
  quiet: 'border-transparent bg-transparent px-2 text-ink enabled:hover:bg-surface-hover enabled:active:bg-selected',
  destructive: 'border-danger bg-danger px-3 text-on-danger enabled:hover:border-danger-hover enabled:hover:bg-danger-hover enabled:active:bg-danger-active',
};

type ButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: keyof typeof variants };

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className = '', type = 'button', variant = 'secondary', ...props },
  ref,
) {
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={[baseClasses, variants[variant], className].join(' ').trim()}
    />
  );
});

export default Button;
