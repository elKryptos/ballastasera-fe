/** Where «Segnala» leads (communitySubmissions, D18): the pages of «Le tue segnalazioni», which open
 * signed out too (D19). */
export const CONTRIBUTE_URLS = {
  night: '/le-tue-segnalazioni/nuova',
  venue: '/le-tue-segnalazioni/locale/nuovo',
  mine: '/le-tue-segnalazioni',
} as const;

/** The look of «Segnala serata» and «Segnala locale» wherever they're offered side by side (the bar under
 * the filters, the top bar's «Cosa vuoi segnalare?»): tinted in their colour, its ink and edge too, the
 * «+» in a filled circle (canvas «Colores», C). The night rose, the venue mint (the badge's pair,
 * readable by day). Whole class strings, so Tailwind finds them. */
export const CONTRIBUTE_TONES = {
  night: { tone: 'border-(--ev-like)/35 bg-(--ev-like-bg) text-(--ev-like)', dot: 'bg-rose text-(--ev-on-rose)' },
  venue: {
    tone: 'border-(--ev-zone-on-text)/35 bg-(--ev-zone-on-bg) text-(--ev-zone-on-text)',
    dot: 'bg-(--ev-badge-bg) text-(--ev-badge-text)',
  },
} as const;
