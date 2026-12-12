import i18n from '../../i18n/index.ts';
import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

interface Props {
  title: ReactNode;
  closeLabel?: string;
  placement?: 'center' | 'start';
  busyMessage?: string;
  returnFocusRef: RefObject<HTMLElement>;
  fallbackFocusRef: RefObject<HTMLElement>;
  onClose(): void;
  children: ReactNode;
}

const focusable = 'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]';

function canFocus(element: HTMLElement | null): element is HTMLElement {
  return !!element && element.isConnected && !element.matches(':disabled') && element.getClientRects().length > 0;
}

export default function Dialog({
  title, closeLabel = i18n.t('ui:close'), placement = 'center', busyMessage,
  returnFocusRef, fallbackFocusRef, onClose, children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = returnFocusRef.current;
    const fallback = fallbackFocusRef.current;
    dialog.showModal();

    const initial = dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]');
    (canFocus(initial) ? initial : titleRef.current)?.focus({ preventScroll: true });

    return () => {
      dialog.close();
      const activeAfterClose = document.activeElement;
      window.requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return;
        const active = document.activeElement;
        // A route change may already have moved focus to its new heading.
        if (active !== activeAfterClose && active !== document.body) return;
        if (canFocus(trigger)) trigger.focus();
        else if (canFocus(fallback)) fallback.focus();
      });
    };
  }, [returnFocusRef, fallbackFocusRef]);

  useLayoutEffect(() => {
    const active = document.activeElement;
    if (busyMessage && (!dialogRef.current?.contains(active) || active?.matches(':disabled'))) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [busyMessage]);

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      // Keep native cancellation from racing the focus restoration on unmount.
      event.preventDefault();
      if (!busyMessage) onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(focusable))
      .filter(element => element.tabIndex >= 0 && canFocus(element));
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;

    if (!first || !last) {
      event.preventDefault();
      titleRef.current?.focus();
    } else if (event.shiftKey ? active === first || !controls.some(control => control === active) : active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  const position = placement === 'start'
    ? 'fixed inset-y-0 start-0 end-auto m-0 h-dvh max-h-dvh w-[min(22rem,calc(100%_-_2rem))] max-w-none'
    : 'w-[calc(100%_-_1.5rem)] max-w-dialog max-h-[calc(100dvh_-_1.5rem)] rounded-dialog';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={event => {
        event.preventDefault();
        if (!busyMessage) onClose();
      }}
      onKeyDown={handleKeyDown}
      className={position + ' overflow-hidden bg-surface p-0 font-academy text-ink shadow-overlay backdrop:bg-scrim'}
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-divider px-4 py-2 sm:px-6">
          <h2 ref={titleRef} id={titleId} tabIndex={-1} className="min-w-0 text-section-title [overflow-wrap:anywhere]">{title}</h2>
          <Button variant="quiet" aria-label={closeLabel} disabled={!!busyMessage} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </Button>
        </header>
        {busyMessage && <p role="status" className="sr-only">{busyMessage}</p>}
        <div aria-busy={!!busyMessage} className="min-h-0 overflow-auto overscroll-contain px-4 py-4 sm:px-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}
