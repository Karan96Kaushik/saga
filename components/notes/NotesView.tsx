import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { NoteCard } from '@/components/notes/NoteCard';
import { NoteEditor } from '@/components/notes/NoteEditor';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useNotes } from '@/hooks/useNotes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useNow } from '@/hooks/useNow';
import { useStoredToggle } from '@/hooks/useStoredToggle';
import { toErrorMessage } from '@/lib/errors';
import { hasCommandKey, isEditableTarget, isInsideOverlay } from '@/lib/keyboard';
import { selectNotes, type NoteFilter } from '@/lib/notes/selectNotes';
import { nextListOverscroll, type OverscrollState } from '@/lib/notes/listOverscroll';
import type { NoteSummary } from '@/lib/supabase/types';

export function NotesView() {
  const { notebookId, tagId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const { loading, error, notebooks, notes, tags, noteTags, createNote, emptyTrash } = useNotes();
  const [revision, setRevision] = useState(0);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [listCollapsed, setListCollapsed] = useStoredToggle('saga:note-list-collapsed');
  const now = useNow();
  const query = params.get('q') ?? '';
  const noteId = params.get('note');

  const filter: NoteFilter = pathname.startsWith('/hidden')
    ? { kind: 'hidden' }
    : pathname.startsWith('/trash')
      ? { kind: 'trash' }
      : pathname.startsWith('/unfiled')
        ? { kind: 'unfiled' }
        : notebookId
          ? { kind: 'notebook', notebookId }
          : tagId
            ? { kind: 'tag', tagId }
            : { kind: 'all' };

  const visible = selectNotes(notes, noteTags, filter, query);
  const selected = notes.find((note) => note.id === noteId) ?? null;
  const editorNote = selected && noteMatchesFilter(selected, filter) ? selected : null;

  const openNewRef = useRef<() => Promise<void>>(async () => undefined);
  const listRef = useRef<HTMLDivElement>(null);
  const overscroll = useRef<OverscrollState>({ accumulated: 0, at: 0 });

  async function openNew() {
    const note = await createNote(filter.kind === 'notebook' ? filter.notebookId : null, {
      hidden: filter.kind === 'hidden',
    });
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('note', note.id);
      next.delete('q');
      return next;
    });
  }

  openNewRef.current = openNew;

  const stepRef = useRef<(delta: number) => void>(() => undefined);
  stepRef.current = (delta: number) => {
    if (visible.length === 0) return;
    const index = visible.findIndex((note) => note.id === editorNote?.id);
    const nextIndex =
      index === -1 ? (delta > 0 ? 0 : visible.length - 1) : Math.min(visible.length - 1, Math.max(0, index + delta));
    const next = visible[nextIndex];
    if (!next || next.id === editorNote?.id) return;
    selectNote(next.id);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-note-id="${next.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };

  useEffect(() => {
    const list = listRef.current;
    if (!list || filter.kind !== 'all' || query.trim()) return;
    const scroller = list;

    function atBottom() {
      return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    }

    function consider(delta: number) {
      const next = nextListOverscroll(overscroll.current, Date.now(), delta, atBottom());
      overscroll.current = { accumulated: next.accumulated, at: next.at };
      if (next.openHidden) navigate('/hidden');
    }

    function onWheel(event: WheelEvent) {
      const distance =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? event.deltaY * 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? event.deltaY * scroller.clientHeight
            : event.deltaY;
      if (distance > 0 && atBottom()) event.preventDefault();
      consider(distance);
    }

    let lastY = 0;
    function onTouchStart(event: TouchEvent) {
      lastY = event.touches[0]?.clientY ?? 0;
    }
    function onTouchMove(event: TouchEvent) {
      const y = event.touches[0]?.clientY ?? lastY;
      const delta = lastY - y;
      lastY = y;
      if (delta > 0 && atBottom()) event.preventDefault();
      consider(delta);
    }

    scroller.addEventListener('wheel', onWheel, { passive: false });
    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      scroller.removeEventListener('wheel', onWheel);
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
    };
  }, [filter.kind, navigate, query, visible.length, loading, isMobile, editorNote?.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (hasCommandKey(event) && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        void openNewRef.current().catch((createError: unknown) => {
          toast.error(toErrorMessage(createError, 'Could not create the note.'));
        });
        return;
      }
      // Arrow keys or j/k move through the list while focus is outside the editor and text fields.
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target) || isInsideOverlay(event.target)) return;
      const delta =
        event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      stepRef.current(delta);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function selectNote(id: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('note', id);
      return next;
    });
  }

  function closeNote() {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('note');
      return next;
    });
  }

  const title =
    query.trim().length > 0
      ? 'Search'
      : filter.kind === 'all'
        ? 'All notes'
        : filter.kind === 'trash'
          ? 'Trash'
          : filter.kind === 'hidden'
            ? 'Hidden'
            : filter.kind === 'unfiled'
            ? 'Unfiled'
            : filter.kind === 'notebook'
              ? (notebooks.find((notebook) => notebook.id === filter.notebookId)?.name ?? 'Notebook')
              : (tags.find((tag) => tag.id === filter.tagId)?.name ?? 'Tag');

  // The open note's editor sets its own live title; the list only names the view.
  useDocumentTitle(editorNote ? null : title);

  // Cmd/Ctrl+Shift+\ collapses or restores the note list while a note is open.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!hasCommandKey(event) || !event.shiftKey) return;
      // Shift turns "\\" into "|" on most layouts, so match the physical key too.
      if (event.code !== 'Backslash' && event.key !== '|' && event.key !== '\\') return;
      event.preventDefault();
      setListCollapsed((current) => !current);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setListCollapsed]);

  if (loading && notes.length === 0) {
    return <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading notes…</div>;
  }

  if (error && notes.length === 0) {
    return <div className="grid h-full place-items-center px-6 text-center text-sm text-muted-foreground">{error}</div>;
  }

  // The list only folds away beside an open note; with nothing open it is the way in.
  const listFolded = !isMobile && listCollapsed && Boolean(editorNote);
  const showList = (!isMobile || !editorNote) && !listFolded;
  const showEditor = !isMobile || Boolean(editorNote);

  return (
    <div className="flex h-full min-h-0">
      {listFolded ? (
        <div className="flex h-full w-11 shrink-0 flex-col items-center border-r border-border py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Show note list"
            aria-expanded={false}
            title="Show note list (⌘⇧\)"
            onClick={() => setListCollapsed(false)}
          >
            <PanelLeftOpen />
          </Button>
        </div>
      ) : null}
      {showList ? (
        <section className="flex h-full min-w-0 flex-1 flex-col border-border md:w-[22rem] md:flex-none md:border-r">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <h1 className="font-serif text-2xl">{title}</h1>
              <p className="text-xs text-muted-foreground">
                {visible.length} {visible.length === 1 ? 'note' : 'notes'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {filter.kind === 'trash' && notes.some((note) => note.trashed_at !== null && !note.is_hidden) ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirmEmpty(true)}>
                  Empty trash
                </Button>
              ) : null}
              {!isMobile && editorNote ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Hide note list"
                  aria-expanded
                  title="Hide note list (⌘⇧\)"
                  onClick={() => setListCollapsed(true)}
                >
                  <PanelLeftClose />
                </Button>
              ) : null}
            </div>
          </div>
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            {visible.length === 0 ? (
              <div className="px-3 py-10 text-sm text-muted-foreground">
                <p>{emptyCopy(filter, query)}</p>
                {filter.kind !== 'trash' && !query.trim() ? (
                  <Button type="button" className="mt-4" size="sm" onClick={() => void openNew()}>
                    New note
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-1">
                {visible.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    now={now}
                    selected={note.id === editorNote?.id}
                    notebookName={
                      filter.kind === 'all' || filter.kind === 'hidden'
                        ? notebooks.find((notebook) => notebook.id === note.notebook_id)?.name
                        : undefined
                    }
                    onSelect={() => selectNote(note.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}
      {showEditor ? (
        <section className="flex h-full min-w-0 flex-1 flex-col">
          {editorNote ? (
            <NoteEditor
              key={`${editorNote.id}:${revision}`}
              noteId={editorNote.id}
              readOnly={editorNote.trashed_at !== null}
              onBack={isMobile ? closeNote : undefined}
              onLeft={closeNote}
              onReplaced={() => setRevision((value) => value + 1)}
            />
          ) : (
            <div className="hidden h-full flex-col items-center justify-center px-8 text-center md:flex">
              <p className="font-serif text-3xl">Select a note</p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Or start a new one. Images and tables stay in the document, and earlier drafts are kept for you.
              </p>
              <Button type="button" className="mt-6" onClick={() => void openNew()}>
                New note
              </Button>
            </div>
          )}
        </section>
      ) : null}
      <ConfirmDialog
        open={confirmEmpty}
        onOpenChange={setConfirmEmpty}
        title="Empty the trash?"
        description="Every note in the trash, including its versions and images, will be deleted."
        confirmLabel="Empty trash"
        destructive
        onConfirm={() => {
          setConfirmEmpty(false);
          void emptyTrash()
            .then((deleted) => {
              closeNote();
              toast.success(deleted === 1 ? 'Deleted 1 note' : `Deleted ${deleted} notes`);
            })
            .catch((emptyError: unknown) => {
              toast.error(toErrorMessage(emptyError, 'Could not empty the trash.'));
            });
        }}
      />
    </div>
  );
}

function noteMatchesFilter(note: NoteSummary, filter: NoteFilter): boolean {
  if (filter.kind === 'hidden') return note.is_hidden && note.trashed_at === null;
  if (filter.kind === 'trash') return note.trashed_at !== null && !note.is_hidden;
  return note.trashed_at === null && !note.is_hidden;
}

function emptyCopy(filter: NoteFilter, query: string): string {
  if (query.trim()) return 'No notes match that search.';
  if (filter.kind === 'trash') return 'Trash is empty.';
  if (filter.kind === 'hidden') return 'No hidden notes.';
  if (filter.kind === 'notebook') return 'This notebook is waiting for its first note.';
  if (filter.kind === 'tag') return 'No notes use this tag yet.';
  if (filter.kind === 'unfiled') return 'Every note is in a notebook.';
  return 'Your saga starts with a single note.';
}
