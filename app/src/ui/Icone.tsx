// The app's few icons, drawn on a 24 px grid with one stroke width.
const TRACES = {
  lire: <path d="M8 5.2c0-.9 1-1.5 1.8-1l10 6.8c.7.5.7 1.5 0 2l-10 6.8c-.8.5-1.8 0-1.8-1z" fill="currentColor" stroke="none" />,
  precedent: <path d="M18 6v12l-9-6zM6 6v12" fill="currentColor" stroke-linejoin="round" />,
  suivant: <path d="M6 6v12l9-6zM18 6v12" fill="currentColor" stroke-linejoin="round" />,
  fermer: <path d="M6 6l12 12M18 6L6 18" />,
  reglages: <path d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM8 14.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z" />,
  livre: <path d="M12 7C10 5.4 7.2 5 4 5v13c3.2 0 6 .4 8 2 2-1.6 4.8-2 8-2V5c-3.2 0-6 .4-8 2zM12 7v13" />,
  son: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11" />,
  annuler: <path d="M8.5 5L4 9.5 8.5 14M4.5 9.5H14a5 5 0 010 10H9" />,
  fait: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  avant: <path d="M15 6l-6 6 6 6" />,
  apres: <path d="M9 6l6 6-6 6" />,
  haut: <path d="M6 15l6-6 6 6" />,
  plein: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  moins: <path d="M6 12h12" />,
  plus: <path d="M6 12h12M12 6v12" />,
  bas: <path d="M6 9l6 6 6-6" />,
};
export function Icone({ n }: { n: keyof typeof TRACES }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {TRACES[n]}
    </svg>
  );
}
