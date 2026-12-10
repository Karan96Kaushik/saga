import { Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, StickyNote, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { FunctionsBanner } from '@/components/layout/FunctionsBanner';
import { SidebarNav } from '@/components/layout/Sidebar';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { useNotes } from '@/hooks/useNotes';
import { useStoredToggle } from '@/hooks/useStoredToggle';
import { toErrorMessage } from '@/lib/errors';
import { hasCommandKey, isEditableTarget } from '@/lib/keyboard';
import { cn } from '@/lib/utils';

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useStoredToggle('saga:sidebar-collapsed');
  const [params, setParams] = useSearchParams();
  const { notebookId } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { createNote } = useNotes();
  const query = params.get('q') ?? '';
  const onSettings = pathname === '/settings';
  const onFiles = pathname === '/files';
  const onHidden = pathname === '/hidden';
  const quietHeader = onSettings || onFiles;
  const searchRef = useRef<HTMLInputElement>(null);

  function setQuery(value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('q', value);
        else next.delete('q');
        return next;
      },
      { replace: true },
    );
  }

  // "/" or Cmd/Ctrl+K jumps to search from anywhere outside a text field.
  useEffect(() => {
    if (quietHeader) return;
    function onKey(event: KeyboardEvent) {
      const commandK = hasCommandKey(event) && event.key.toLowerCase() === 'k';
      const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !isEditableTarget(event.target);
      if (!commandK && !slash) return;
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quietHeader]);

  // Cmd/Ctrl+\ collapses or restores the sidebar on wider screens.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!hasCommandKey(event) || event.shiftKey || event.key !== '\\') return;
      event.preventDefault();
      setNavCollapsed((current) => !current);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setNavCollapsed]);

  async function onCreate() {
    try {
      const note = await createNote(notebookId ?? null, { hidden: onHidden });
      const path = onHidden ? '/hidden' : notebookId ? `/notebooks/${notebookId}` : '/';
      navigate(`${path}?note=${note.id}`);
    } catch (error) {
      toast.error(toErrorMessage(error, 'Could not create the note.'));
    }
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside
        className={cn('hidden w-60 shrink-0 bg-sidebar text-sidebar-foreground', !navCollapsed && 'md:flex')}
        aria-label="Library"
      >
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        <FunctionsBanner />
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation"
            onClick={() => setNavOpen(true)}
          >
            <Menu />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={navCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            aria-expanded={!navCollapsed}
            title={navCollapsed ? 'Show sidebar (⌘\\)' : 'Hide sidebar (⌘\\)'}
            onClick={() => setNavCollapsed((current) => !current)}
          >
            {navCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          {quietHeader ? (
            <h1 className="font-serif text-xl">{onFiles ? 'Files' : 'Settings'}</h1>
          ) : (
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search notes</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return;
                  if (query) setQuery('');
                  else event.currentTarget.blur();
                }}
                placeholder="Search notes"
                title="Search notes (/ or ⌘K)"
                className="h-9 w-full rounded-full border border-border bg-paper pl-9 pr-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </label>
          )}
          <div className="ml-auto flex items-center gap-1">
            {quietHeader ? null : (
              <Button type="button" size="sm" onClick={() => void onCreate()}>
                <Plus />
                New note
              </Button>
            )}
            <ThemeToggle />
          </div>
        </header>
        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-paper md:hidden">
        <MobileLink to="/" label="Notes" icon={<StickyNote className="size-4" />} />
        <button
          type="button"
          className="flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground"
          onClick={() => setNavOpen(true)}
        >
          <Menu className="size-4" />
          Library
        </button>
        <MobileLink to="/trash" label="Trash" icon={<Trash2 className="size-4" />} />
        <MobileLink to="/settings" label="Settings" icon={<Settings className="size-4" />} />
      </nav>
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SidebarNav onNavigate={() => setNavOpen(false)} />
      </Sheet>
    </div>
  );
}

function MobileLink({ to, label, icon }: { to: string; label: string; icon: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'flex flex-col items-center gap-1 py-2 text-[11px]',
          isActive ? 'text-foreground' : 'text-muted-foreground',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}
