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
  return <bdi className="max-w-full rounded-badge bg-surface-subtle px-2 py-1 text-meta text-ink-secondary [overflow-wrap:anywhere]">{level}</bdi>;
}

function CourseActions({ course, disabled, onOpen }: CourseRowProps) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="quiet" aria-label={'Edit ' + course.title} disabled={disabled} onClick={event => onOpen('edit', course.id, event.currentTarget)}>
        <Pencil size={16} aria-hidden="true" />
        <span className="md:sr-only">Edit</span>
      </Button>
      <Button variant="quiet" aria-label={'Delete ' + course.title} disabled={disabled} onClick={event => onOpen('delete', course.id, event.currentTarget)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="md:sr-only">Delete</span>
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
        <h1 ref={headingRef} id="courses-heading" tabIndex={-1} className="text-page-title lg:text-page-title-wide">Courses</h1>
        <Button
          variant="primary"
          onClick={event => {
            returnFocusRef.current = event.currentTarget;
            controller.openCreate();
          }}
          disabled={loading || !!listError || busy || state.editor !== null || state.toDelete !== null}
        >
          <Plus size={20} aria-hidden="true" />
          Add Course
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3 rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="text-label text-ink-secondary">Loading courses...</p>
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
          }}>Retry</Button>
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-panel border border-divider bg-surface p-4 sm:p-6">
          <h2 className="text-section-title">No courses found</h2>
          <p className="mt-2 text-ink-secondary">Add a course to get started.</p>
        </div>
      ) : (
        <div className="rounded-panel border border-divider bg-surface">
          <ul aria-label="Courses" className="divide-y divide-divider md:hidden">
            {courses.map(course => (
              <li key={course.id} className="min-w-0 px-4 py-3">
                <CourseName course={course} disabled={busy} onOpen={openCourse} />
                <p className="mt-1 text-label text-ink-secondary">Level <CourseLevel level={course.level} /></p>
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
                <th scope="col" className="rounded-ss-panel px-4 py-3 text-start text-label font-semibold text-ink-secondary">Name</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold text-ink-secondary">Level</th>
                <th scope="col" className="px-3 py-3 text-start text-label font-semibold text-ink-secondary">Description</th>
                <th scope="col" className="rounded-se-panel px-3 py-3 text-start text-label font-semibold text-ink-secondary">Actions</th>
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
          title="Delete Course"
          closeLabel="Close course deletion"
          busyMessage={deleting ? 'Deleting course...' : undefined}
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={controller.closeDelete}
        >
          <p lang="fa" dir="rtl" className="mb-4 text-body text-ink-secondary [overflow-wrap:anywhere]">
            حذف دوره «<bdi>{state.toDelete.title}</bdi>» به‌صورت منطقی، تمام کلاس‌ها و برنامه‌های وابسته را از مدار خارج و ثبت‌نام‌های فعال آن‌ها را لغو می‌کند. مانده همان کلاس‌ها بخشوده می‌شود و اصل مبالغ، پرداخت‌ها و نمره‌ها در سوابق باقی می‌مانند.
          </p>
          {state.deleteError && <p role="alert" className="mb-4 text-danger-fg [overflow-wrap:anywhere]">{state.deleteError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button data-dialog-initial-focus disabled={deleting} onClick={controller.closeDelete}>Cancel</Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void controller.confirmDelete()}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </Dialog>
      )}

      {state.detailOpen && (
        <Dialog
          title={<>Course Details — <bdi>{state.detail?.title ?? state.detailTarget?.title}</bdi></>}
          closeLabel="Close course details"
          returnFocusRef={returnFocusRef}
          fallbackFocusRef={headingRef}
          onClose={controller.closeDetails}
        >
          {state.loadingDetails ? <p role="status" className="text-ink-secondary">Loading course details...</p>
            : state.detailError ? <p role="alert" className="text-danger-fg [overflow-wrap:anywhere]">{state.detailError}</p>
            : state.detail && (
              <dl className="space-y-4">
                <div><dt className="text-label text-ink-secondary">Title</dt><dd dir="auto" className="mt-1 [overflow-wrap:anywhere]">{state.detail.title}</dd></div>
                <div><dt className="text-label text-ink-secondary">Level</dt><dd className="mt-1"><CourseLevel level={state.detail.level} /></dd></div>
                <div><dt className="text-label text-ink-secondary">Description</dt><dd dir="auto" className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{state.detail.description ?? '—'}</dd></div>
              </dl>
            )}
          <div className="mt-6 flex justify-end"><Button onClick={controller.closeDetails}>Close</Button></div>
        </Dialog>
      )}
    </AppShell>
  );
}
