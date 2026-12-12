import { courseLevelLabel, isolateText } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useRef } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import CourseEditorDialog from '../../components/CourseEditorDialog';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { useCourses } from '../../hooks/useCourses';
import type { Course } from '../../types/Courses';

type CourseAction = 'details' | 'edit' | 'delete';

interface CourseRowProps {
  course: Course;
  disabled: boolean;
  onOpen(action: CourseAction, id: number, trigger: HTMLButtonElement): void;
}

function CourseName({ course, disabled, onOpen }: CourseRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={event => onOpen('details', course.id, event.currentTarget)}
      className="academy-focus inline-flex min-h-control max-w-full items-center rounded-control text-start font-semibold text-primary underline decoration-primary/50 underline-offset-4 enabled:hover:decoration-primary disabled:text-ink-muted disabled:no-underline"
    >
      <bdi className="min-w-0 [overflow-wrap:anywhere]">{course.title}</bdi>
    </button>
  );
}

function CourseLevel({ level }: { level: string }) {
  return <bdi className="max-w-full rounded-badge bg-surface-subtle px-2 py-1 text-meta text-ink-secondary [overflow-wrap:anywhere]">{courseLevelLabel(level)}</bdi>;
}

function CourseActions({ course, disabled, onOpen }: CourseRowProps) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={i18n.t('academics:editNamedCourse', { name: course.title })} disabled={disabled} onClick={event => onOpen('edit', course.id, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:edit')}</span>
      </Button>
      <Button variant="quiet" aria-label={i18n.t('academics:deleteNamedCourse', { name: course.title })} disabled={disabled} onClick={event => onOpen('delete', course.id, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">{i18n.t('ui:delete')}</span>
      </Button>
    </div>
  );
}

export default function Courses() {
  const { state, controller } = useCourses();
  const { courses, loading, listError, saving, deleting } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const busy = saving || deleting;

  function openCourse(action: CourseAction, id: number, trigger: HTMLButtonElement) {
    returnFocusRef.current = trigger;
    switch (action) {
      case 'details': void controller.openDetails(id); break;
      case 'edit': controller.openEdit(id); break;
      case 'delete': controller.openDelete(id); break;
    }
  }

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 ref={headingRef} id="courses-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:courses')}</h1>
        <Button
          variant="primary"
          onClick={event => {
            returnFocusRef.current = event.currentTarget;
            controller.openCreate();
          }}
          disabled={loading || !!listError || busy || state.editor !== null || state.toDelete !== null}
        >
          <Plus size={20} aria-hidden="true" />
          {i18n.t('academics:addCourse')}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3 rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="text-label text-ink-secondary">{i18n.t('academics:loadingCourses')}</p>
          <div aria-hidden="true" className="space-y-3">
            <div className="h-3 w-2/3 rounded-control bg-surface-subtle" />
            <div className="h-3 w-1/2 rounded-control bg-surface-subtle" />
            <div className="h-3 w-3/5 rounded-control bg-surface-subtle" />
          </div>
        </div>
      ) : listError ? (
        <div className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg sm:p-6">
          <p role="alert" className="[overflow-wrap:anywhere]">{listError}</p>
          <Button onClick={() => {
            headingRef.current?.focus();
            void controller.reload();
          }}>{i18n.t('ui:retry')}</Button>
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <h2 className="text-section-title">{i18n.t('academics:noCoursesFound')}</h2>
          <p className="mt-2 text-ink-secondary">{i18n.t('academics:addACourseToGetStarted')}</p>
        </div>
      ) : (
        <div className="rounded-panel border border-divider bg-surface">
          <ul aria-label={i18n.t('ui:courses')} className="divide-y divide-divider md:hidden">
            {courses.map(course => (
              <li key={course.id} className="min-w-0 px-4 py-3">
                <CourseName course={course} disabled={busy} onOpen={openCourse} />
                <p className="mt-1 text-label text-ink-secondary">{i18n.t('academics:level')} <CourseLevel level={course.level} /></p>
                {course.description && (
                  <p dir="auto" className="mt-3 line-clamp-2 text-label font-normal text-ink-secondary [overflow-wrap:anywhere]">{course.description}</p>
                )}
                <div className="mt-2"><CourseActions course={course} disabled={busy} onOpen={openCourse} /></div>
              </li>
            ))}
          </ul>

          <table aria-labelledby="courses-heading" className="hidden w-full table-fixed border-collapse text-start md:table">
            <colgroup>
              <col className="w-[36%]" />
              <col className="w-[18%]" />
              <col />
              <col className="w-[7.5rem]" />
            </colgroup>
            <thead className="border-b border-divider bg-surface-subtle">
              <tr>
                <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold text-ink-secondary">{i18n.t('ui:name')}</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold text-ink-secondary">{i18n.t('academics:level')}</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold text-ink-secondary">{i18n.t('academics:description')}</th>
                <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold text-ink-secondary">{i18n.t('ui:actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {courses.map(course => (
                <tr key={course.id}>
                  <th scope="row" className="px-4 py-2 text-start text-label">
                    <CourseName course={course} disabled={busy} onOpen={openCourse} />
                  </th>
                  <td className="px-3 py-2"><CourseLevel level={course.level} /></td>
                  <td className="px-3 py-2 text-label font-normal text-ink-secondary">
                    <span dir="auto" className="line-clamp-2 [overflow-wrap:anywhere]">{course.description ?? '—'}</span>
                  </td>
                  <td className="px-3 py-2"><CourseActions course={course} disabled={busy} onOpen={openCourse} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {state.editor && (
        <CourseEditorDialog
          mode={state.editor}
          form={state.form}
          busy={saving}
          error={state.formError}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onField={controller.setField}
          onClose={controller.closeEditor}
          onSubmit={() => void controller.save()}
        />
      )}

      {state.toDelete && (
        <Dialog
          title={i18n.t('academics:deleteCourse')}
          closeLabel={i18n.t('academics:closeCourseDeletion')}
          busyMessage={deleting ? i18n.t('academics:deletingCourse') : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={controller.closeDelete}
        >
          <p className="mb-4 text-body text-ink-secondary [overflow-wrap:anywhere]">
            {i18n.t('academics:archiveCourseWarning', { name: isolateText(state.toDelete.title) })}
          </p>
          {state.deleteError && <p role="alert" className="mb-4 text-danger-fg [overflow-wrap:anywhere]">{state.deleteError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={deleting} onClick={controller.closeDelete}>{i18n.t('ui:cancel')}</Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void controller.confirmDelete()}>
              {deleting ? i18n.t('academics:deleting') : i18n.t('ui:delete')}
            </Button>
          </div>
        </Dialog>
      )}

      {state.detailOpen && (
        <Dialog
          title={<>{i18n.t('academics:courseDetails')} <bdi>{state.detail?.title ?? state.detailTarget?.title}</bdi></>}
          closeLabel={i18n.t('academics:closeCourseDetails')}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={controller.closeDetails}
        >
          {state.loadingDetails ? <p role="status" className="text-ink-secondary">{i18n.t('academics:loadingCourseDetails')}</p>
            : state.detailError ? <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{state.detailError}</p>
            : state.detail && (
              <dl className="space-y-4">
                <div><dt className="text-label text-ink-secondary">{i18n.t('academics:title')}</dt><dd dir="auto" className="mt-1 [overflow-wrap:anywhere]">{state.detail.title}</dd></div>
                <div><dt className="text-label text-ink-secondary">{i18n.t('academics:level')}</dt><dd className="mt-1"><CourseLevel level={state.detail.level} /></dd></div>
                <div><dt className="text-label text-ink-secondary">{i18n.t('academics:description')}</dt><dd dir="auto" className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{state.detail.description ?? '—'}</dd></div>
              </dl>
            )}
          <div className="mt-6 flex justify-end"><Button onClick={controller.closeDetails}>{i18n.t('ui:close')}</Button></div>
        </Dialog>
      )}
    </AppShell>
  );
}
