import { useEffect } from 'react';

export function useDocumentTitle(...parts: (string | null | undefined)[]) {
  const title = parts.filter(Boolean).join(' · ');
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
