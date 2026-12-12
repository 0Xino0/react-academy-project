import i18n from '../i18n/index.ts';
import { useId, type RefObject } from 'react';
import type { CourseFormData } from '../types/Courses';
import Button from './ui/Button';
import Dialog from './ui/Dialog';

interface Props {
  mode: 'create' | 'edit';
  form: CourseFormData;
  busy: boolean;
  error: string | null;
  returnFocusRef: RefObject<HTMLElement>;
  fallbackFocusRef: RefObject<HTMLElement>;
  onField(field: keyof CourseFormData, value: string): void;
  onClose(): void;
  onSubmit(): void;
}

const fieldClass = 'academy-focus mt-2 block min-h-control w-full rounded-control border border-control-border bg-surface px-3 py-2 text-body text-ink disabled:bg-disabled-surface disabled:text-ink-muted';

export default function CourseEditorDialog({
  mode, form, busy, error, returnFocusRef, fallbackFocusRef, onField, onClose, onSubmit,
}: Props) {
  const nameId = useId();
  const levelId = useId();
  const descriptionId = useId();
  const errorId = useId();

  return (
    <Dialog
      title={mode === 'create' ? i18n.t('academics:addNewCourse') : i18n.t('academics:editCourse')}
      closeLabel={i18n.t('academics:closeCourseForm')}
      busyMessage={busy ? i18n.t('academics:savingCourse') : undefined}
      returnFocusRef={returnFocusRef}
      fallbackFocusRef={fallbackFocusRef}
      onClose={onClose}
    >
      <form aria-describedby={error ? errorId : undefined} onSubmit={event => { event.preventDefault(); onSubmit(); }} className="space-y-4">
        {error && (
          <p id={errorId} role="alert" className="rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-danger-fg [overflow-wrap:anywhere]">
            {error}
          </p>
        )}
        <div>
          <label htmlFor={nameId} className="block text-label">{i18n.t('ui:name')}</label>
          <input id={nameId} type="text" dir="auto" required maxLength={255} disabled={busy} value={form.title}
            onChange={event => onField('title', event.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={levelId} className="block text-label">{i18n.t('academics:level')}</label>
          <select id={levelId} required disabled={busy} value={form.level} onChange={event => onField('level', event.target.value)} className={fieldClass}>
            <option value="">{i18n.t('academics:selectLevel')}</option>
            <option value="Beginner">{i18n.t('ui:beginner')}</option>
            <option value="Intermediate">{i18n.t('ui:intermediate')}</option>
            <option value="Advanced">{i18n.t('ui:advanced')}</option>
          </select>
        </div>
        <div>
          <label htmlFor={descriptionId} className="block text-label">{i18n.t('academics:description')}</label>
          <textarea id={descriptionId} rows={4} dir="auto" disabled={busy} value={form.description}
            onChange={event => onField('description', event.target.value)} className={fieldClass + ' resize-y'} />
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button disabled={busy} onClick={onClose}>{i18n.t('ui:cancel')}</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving...' : mode === 'create' ? i18n.t('academics:addCourse') : i18n.t('academics:saveChanges')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
