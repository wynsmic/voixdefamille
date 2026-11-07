import { useEffect } from 'react';

/** Per-page title, and `noindex` for pages that must not be indexed yet. */
export function usePageMeta(
  title: string,
  options: { noindex?: boolean; noReferrer?: boolean } = {},
) {
  useEffect(() => {
    document.title = title ? `${title} · Voix de Famille` : 'Voix de Famille';
    const metas: HTMLMetaElement[] = [];
    const add = (name: string, content: string) => {
      const meta = document.createElement('meta');
      meta.name = name;
      meta.content = content;
      document.head.appendChild(meta);
      metas.push(meta);
    };
    if (options.noindex) add('robots', 'noindex');
    // Pages whose URL holds a secret token must not leak it to other sites.
    if (options.noReferrer) add('referrer', 'no-referrer');
    return () => metas.forEach((m) => m.remove());
  }, [title, options.noindex, options.noReferrer]);
}
