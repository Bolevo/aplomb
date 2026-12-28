// The link to the app, on the pages beside it. Come from the app, one goes back to it as it was left, however many
// pages were read since; the browser knows where it is in the history. Otherwise, or in an older browser, the link opens it.
import './retour.css';

const lien = document.querySelector<HTMLAnchorElement>('.retour a')!;
lien.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || typeof navigation === 'undefined' || !navigation.currentEntry) return;
  const app = new URL('./', location.href).pathname, ici = navigation.currentEntry.index;
  const la = navigation.entries().slice(0, ici).findLast((x) => x.url && [app, `${app}index.html`].includes(new URL(x.url).pathname));
  if (!la) return;
  e.preventDefault();
  history.go(la.index - ici);
});
