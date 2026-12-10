/** True when a key press belongs to a text field or the note editor, so global shortcuts should stay out of it. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/** True for the platform's command chord: Cmd on macOS, Ctrl elsewhere (either is accepted). */
export function hasCommandKey(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey;
}

/** True when focus sits in a menu, dialog or listbox, which use the arrow keys themselves. */
export function isInsideOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('[role="menu"],[role="dialog"],[role="alertdialog"],[role="listbox"]'));
}
