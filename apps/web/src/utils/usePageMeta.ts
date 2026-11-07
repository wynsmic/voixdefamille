import { useEffect } from 'react';

/** Per-page title, and `noindex` for pages that must not be indexed yet. */
export function usePageMeta(title: string, options: { noindex?: boolean } = {}) {
  useEffect(() => {
    document.title = title ? `${title} · Voix de Famille` : 'Voix de Famille';
    if (!options.noindex) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [title, options.noindex]);
}
