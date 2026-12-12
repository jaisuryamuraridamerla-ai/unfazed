// Minimal allow-list sanitizer for TipTap HTML before it is injected into a page.
// Keeps basic formatting only; drops scripts, event handlers, styles, links, images.
const ALLOWED = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'CODE', 'PRE', 'HR']);

export function sanitizeHtml(html = '') {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 1) {
        if (!ALLOWED.has(child.tagName)) {
          // keep the text of unknown tags, drop the tag (and everything dangerous inside scripts/styles)
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(child.tagName)) child.remove();
          else {
            walk(child);
            child.replaceWith(...child.childNodes);
          }
          return;
        }
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        walk(child);
      } else if (child.nodeType !== 3) {
        child.remove();
      }
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
