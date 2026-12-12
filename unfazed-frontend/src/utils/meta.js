import { useEffect } from 'react';

function setTag(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value || '');
}

// Sets <title> and Open Graph tags while a page is mounted.
// (Social crawlers don't run JS - for them the backend serves /og/:slug.)
export function useDocumentMeta({ title, description, image, url }) {
  useEffect(() => {
    if (!title) return;
    const prev = document.title;
    document.title = title;
    setTag('name', 'description', description);
    setTag('property', 'og:title', title);
    setTag('property', 'og:description', description);
    setTag('property', 'og:type', 'profile');
    setTag('property', 'og:url', url || window.location.href);
    if (image) setTag('property', 'og:image', image);
    return () => {
      document.title = prev;
    };
  }, [title, description, image, url]);
}
