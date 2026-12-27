/**
 * Bespoke hand-crafted SVG icon library for Santa's Delivery Nightmare 3D.
 * Replaces generic unicode emojis with consistent, crisp, storybook brass/velvet game iconography.
 */

export type IconName =
  | 'sleigh'
  | 'play'
  | 'flame'
  | 'parol'
  | 'compass'
  | 'tree'
  | 'wrench'
  | 'cloud'
  | 'cloudCheck'
  | 'volumeOn'
  | 'volumeOff'
  | 'sparkle'
  | 'camera'
  | 'coin'
  | 'star'
  | 'starOutline'
  | 'gift'
  | 'clock'
  | 'heart'
  | 'heartEmpty'
  | 'wind'
  | 'shield'
  | 'pause'
  | 'restart'
  | 'home'
  | 'lock'
  | 'check'
  | 'close'
  | 'arrowLeft'
  | 'arrowRight'
  | 'krampus'
  | 'trophy'
  | 'download'
  | 'copy'
  | 'target'
  | 'magnet'
  | 'radar'
  | 'snowflake'
  | 'ribbon'
  | 'chevronRight'
  | 'sync'
  | 'key'
  | 'eye'
  | 'eyeOff'
  | 'user'
  | 'logout'
  | 'settings'
  | 'trash';

const PATHS: Record<IconName, string> = {
  sleigh:
    '<path d="M3 16h15a3 3 0 0 0 3-3V9c0-.6-.4-1-1-1h-2.5l-1.8 3H9.5L7.8 7.5A1.5 1.5 0 0 0 6.4 6.5H4a1 1 0 0 0-1 1V16Z"/><path d="M2 19h17.5a3.5 3.5 0 0 0 3.5-3.5"/><path d="M7 16v3M15 16v3"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
  flame:
    '<path d="M12 2.5c1.5 3 5.5 5.2 5.5 10.2a5.5 5.5 0 1 1-11 0c0-2.3 1.1-4.3 2.5-5.7-.1 1.6.7 2.8 1.9 3.2-.6-2.4-.2-5.4 1.1-7.7Z"/>',
  parol:
    '<polygon points="12 2 14.3 8.2 20.5 6.5 16.5 11.7 22 14.5 15.5 15.2 16 21.5 12 16.8 8 21.5 8.5 15.2 2 14.5 7.5 11.7 3.5 6.5 9.7 8.2" fill="currentColor" opacity="0.22"/><polygon points="12 2 14.2 8.4 20.5 6.8 16.2 11.8 21.8 14.6 15.4 15.1 15.8 21.2 12 16.6 8.2 21.2 8.6 15.1 2.2 14.6 7.8 11.8 3.5 6.8 9.8 8.4"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>',
  compass:
    '<circle cx="12" cy="12" r="9.2"/><polygon points="15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6 15.8 8.2" fill="currentColor" opacity="0.28"/><polygon points="15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6 15.8 8.2"/>',
  tree:
    '<path d="M12 2.5 6.5 10h2.8L5 16h3.2L4 21h16l-4.2-5H19l-4.3-6h2.8L12 2.5Z"/><path d="M12 21v2"/>',
  wrench:
    '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9l-5.3 5.3a1.8 1.8 0 0 0 2.5 2.5l5.3-5.3a4.5 4.5 0 0 0 5.9-5.9l-2.4 2.4-2.5-2.5 2.4-2.4Z"/>',
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.6 8.8 4.2 4.2 0 0 0 7 18Z"/>',
  cloudCheck:
    '<path d="M6.8 18h10.7a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.6 8.8 4.2 4.2 0 0 0 6.8 18Z"/><path d="m9.5 13.2 1.8 1.8 3.5-3.6"/>',
  volumeOn:
    '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.6 6a8.5 8.5 0 0 1 0 12"/>',
  volumeOff: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6M21 9l-5 6"/>',
  sparkle:
    '<path d="M12 2.5 14 8.5 20 10.5 14 12.5 12 18.5 10 12.5 4 10.5 10 8.5 12 2.5Z"/><path d="M19 16.5 19.8 18.7 22 19.5 19.8 20.3 19 22.5 18.2 20.3 16 19.5 18.2 18.7 19 16.5Z" fill="currentColor" stroke="none"/>',
  camera:
    '<rect x="3" y="6.5" width="13.5" height="11" rx="2"/><path d="m16.5 10 4.5-2.5v9L16.5 14"/>',
  coin:
    '<circle cx="12" cy="12" r="8.8" fill="currentColor" opacity="0.2"/><circle cx="12" cy="12" r="8.8"/><polygon points="12 7.2 13.3 10.2 16.5 10.5 14 12.6 14.8 15.8 12 14 9.2 15.8 10 12.6 7.5 10.5 10.7 10.2" fill="currentColor" stroke="none"/>',
  star:
    '<polygon points="12 2.6 14.9 8.5 21.4 9.4 16.7 14 17.8 20.5 12 17.4 6.2 20.5 7.3 14 2.6 9.4 9.1 8.5" fill="currentColor" stroke="currentColor" stroke-width="1.4"/>',
  starOutline:
    '<polygon points="12 2.6 14.9 8.5 21.4 9.4 16.7 14 17.8 20.5 12 17.4 6.2 20.5 7.3 14 2.6 9.4 9.1 8.5"/>',
  gift:
    '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20v-8"/><path d="M12 8v13.5"/><path d="M12 8H8.4a2.2 2.2 0 1 1 0-4.4C10.8 3.6 12 8 12 8Z"/><path d="M12 8h3.6a2.2 2.2 0 1 0 0-4.4C13.2 3.6 12 8 12 8Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2.2"/>',
  heart:
    '<path d="M12 20.4s-7.4-4.7-9-9.1C1.7 7.8 4.2 4.5 7.6 4.5c2 0 3.5 1.1 4.4 2.5.9-1.4 2.4-2.5 4.4-2.5 3.4 0 5.9 3.3 4.6 6.8-1.6 4.4-9 9.1-9 9.1Z" fill="currentColor"/>',
  heartEmpty:
    '<path d="M12 20.4s-7.4-4.7-9-9.1C1.7 7.8 4.2 4.5 7.6 4.5c2 0 3.5 1.1 4.4 2.5.9-1.4 2.4-2.5 4.4-2.5 3.4 0 5.9 3.3 4.6 6.8-1.6 4.4-9 9.1-9 9.1Z"/>',
  wind: '<path d="M3 8.5h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 13h15a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 17.5h7.5a2 2 0 1 1-2 2"/>',
  shield:
    '<path d="M12 2.8 4.5 5.8v5.5c0 4.9 3.2 8.7 7.5 10.2 4.3-1.5 7.5-5.3 7.5-10.2V5.8L12 2.8Z" fill="currentColor" opacity="0.18"/><path d="M12 2.8 4.5 5.8v5.5c0 4.9 3.2 8.7 7.5 10.2 4.3-1.5 7.5-5.3 7.5-10.2V5.8L12 2.8Z"/><path d="M12 7.5v8M8.5 11.5h7"/>',
  pause:
    '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
  restart: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 3.5v5h5"/>',
  home: '<path d="M3.5 10.8 12 3.5l8.5 7.3"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5.5h4V20"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.2 10.5V7.5a3.8 3.8 0 0 1 7.6 0v3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  krampus:
    '<path d="M4.5 4.5c-.5 3.6 1.2 6.2 3.8 7.3M19.5 4.5c.5 3.6-1.2 6.2-3.8 7.3"/><path d="M6.5 10.5c0 5.5 2.5 9.5 5.5 10.5 3-1 5.5-5 5.5-10.5-1.8-.9-3.6-1.3-5.5-1.3s-3.7.4-5.5 1.3Z"/><circle cx="9.6" cy="13.2" r="1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="13.2" r="1" fill="currentColor" stroke="none"/>',
  trophy:
    '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2.5A3.5 3.5 0 0 0 7.5 12M17 6h3v2.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 14v5M8.5 20h7"/>',
  download: '<path d="M12 4v11"/><path d="m7.5 10.8 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="12" rx="2"/><path d="M5.5 15.5h-.8a1.7 1.7 0 0 1-1.7-1.7V5.2a1.7 1.7 0 0 1 1.7-1.7h8.6a1.7 1.7 0 0 1 1.7 1.7v.8"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 4h3.5v8a2.5 2.5 0 0 0 5 0V4H18"/><path d="M6 8h3.5M14.5 8H18"/>',
  radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12 18 6"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  snowflake:
    '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2M4.5 9.5l2 2.5-2 2.5M19.5 9.5l-2 2.5 2 2.5"/>',
  ribbon:
    '<path d="M12 12 7 7a3.2 3.2 0 1 1 5-4 3.2 3.2 0 1 1 5 4l-5 5Z"/><path d="m12 12-5 8.5 3.2-1.2 1.8 2.2M12 12l5 8.5-3.2-1.2-1.8 2.2"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.4-4.6L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.4 4.6L20 15.5"/><path d="M20 20v-4.5h-4.5"/>',
  key: '<circle cx="8.2" cy="15.2" r="4.2"/><path d="m11.2 12.2 8.3-8.3M16.5 6.9l2.5 2.5M14 9.4l2 2"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.2A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.2 17.2 0 0 1-3.2 4.1"/><path d="M6.7 6.8C4 8.7 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.3 4.1-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  logout: '<path d="M9 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  settings:
    '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1Z"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/><path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>'
};

export function icon(name: IconName, size = 18, extraClass = ''): string {
  const cls = extraClass ? `ico ${extraClass}` : 'ico';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}

/** Ornamental brass filigree corner flourish for storybook game panels */
export function panelFiligreeCorners(): string {
  return `
    <span class="filigree-corner tl" aria-hidden="true"></span>
    <span class="filigree-corner tr" aria-hidden="true"></span>
    <span class="filigree-corner bl" aria-hidden="true"></span>
    <span class="filigree-corner br" aria-hidden="true"></span>
  `;
}

/** Delicate golden holiday crest divider with central Capiz Parol star */
export function ornamentDivider(compact = false): string {
  return `
    <div class="ornament-divider ${compact ? 'compact' : ''}" aria-hidden="true">
      <span class="ornament-line"></span>
      <span class="ornament-star">${icon('parol', compact ? 13 : 16)}</span>
      <span class="ornament-line"></span>
    </div>
  `;
}
