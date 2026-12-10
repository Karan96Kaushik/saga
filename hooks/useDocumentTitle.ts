import { useEffect } from 'react';

const APP_NAME = 'Saga';

/** Sets the page <title> to "<title> · Saga" while mounted; pass null to leave it alone. */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (title === null) return;
    const text = title.trim();
    document.title = text ? `${text} · ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = APP_NAME;
    };
  }, [title]);
}
