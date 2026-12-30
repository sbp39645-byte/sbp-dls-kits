export const KIT_PARTS = ['shirt', 'shorts', 'socks'] as const;
export type KitPart = (typeof KIT_PARTS)[number];

export const KIT_PATTERNS = [
  'solid',
  'stripes',
  'pinstripes',
  'hoops',
  'sash',
  'halves',
  'quarters',
  'checks',
  'gradient',
  'diagonal',
  'yoke',
] as const;
export type KitPattern = (typeof KIT_PATTERNS)[number];

export const COLOR_SLOTS = ['primary', 'secondary', 'accent'] as const;
export type ColorSlot = (typeof COLOR_SLOTS)[number];

export interface Kit {
  id?: string;
  name: string;
  team: string;
  sponsor: string;
  number: string;
  pattern: KitPattern;
  primary: string;
  secondary: string;
  accent: string;
  sleeveMode: ColorSlot;
  collarMode: ColorSlot;
  shortsMode: ColorSlot;
  socksMode: ColorSlot;
  createdAt?: number;
}

export const PATTERN_LABELS: Record<KitPattern, string> = {
  solid: 'Solid',
  stripes: 'Vertical stripes',
  pinstripes: 'Pinstripes',
  hoops: 'Hoops',
  sash: 'Sash',
  halves: 'Halves',
  quarters: 'Quarters',
  checks: 'Checks',
  gradient: 'Gradient',
  diagonal: 'Diagonal stripes',
  yoke: 'Shoulder yoke',
};

export const EMPTY_KIT: Kit = {
  name: 'Custom Kit',
  team: 'Dream FC',
  sponsor: 'APPJET',
  number: '10',
  pattern: 'stripes',
  primary: '#1d3fbf',
  secondary: '#ffffff',
  accent: '#f5b301',
  sleeveMode: 'primary',
  collarMode: 'secondary',
  shortsMode: 'secondary',
  socksMode: 'primary',
};
