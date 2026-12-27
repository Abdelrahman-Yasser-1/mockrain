/** Familiar tokens. Keys omit the --md- CSS prefix. */
export interface DesignTokens {
  readonly ink: string;
  readonly panel: string;
  readonly elev: string;
  readonly elev2: string;
  readonly input: string;
  readonly line: string;
  readonly line2: string;
  readonly line3: string;
  readonly chalk: string;
  readonly dim: string;
  readonly faint: string;
  readonly ghost: string;
  readonly live: string;
  readonly machine: string;
  readonly healthy: string;
  readonly failed: string;
  readonly mock: string;
  readonly warn: string;
  readonly 'live-dim': string;
  readonly 'machine-dim': string;
  readonly 'healthy-dim': string;
  readonly 'failed-dim': string;
  readonly 'mock-dim': string;
  readonly 'warn-dim': string;
  readonly 'on-live': string;
  readonly 'control-border': string;
  readonly solid: string;
  readonly 'solid-hover': string;
  readonly 'on-solid': string;
  readonly 'syntax-key': string;
  readonly 'syntax-string': string;
  readonly 'syntax-number': string;
  readonly tabStrip: string;
  readonly tree: string;
  readonly 'shadow-before': string;
  readonly 'shadow-edge': string;
  readonly check: string;
  readonly 'shadow-tab': string;
  readonly 'shadow-selected': string;
  readonly 'shadow-focus': string;
  readonly 'shadow-tour': string;
  readonly scrim: string;
  readonly ui: string;
  readonly mono: string;
  readonly ar: string;
  readonly 'fs-xs': string;
  readonly 'fs-sm': string;
  readonly 'fs-base': string;
  readonly 'fs-md': string;
  readonly 'fs-lg': string;
  readonly 'fs-xl': string;
  readonly 'fs-title': string;
  readonly 'fs-page': string;
  readonly 'lh-tight': string;
  readonly 'lh-ui': string;
  readonly 'lh-ar': string;
  readonly 'fw-regular': string;
  readonly 'fw-medium': string;
  readonly 'fw-semibold': string;
  readonly s1: string;
  readonly s2: string;
  readonly s3: string;
  readonly s4: string;
  readonly s5: string;
  readonly s6: string;
  readonly s7: string;
  readonly s8: string;
  readonly s9: string;
  readonly s10: string;
  readonly r1: string;
  readonly r2: string;
  readonly r3: string;
  readonly r4: string;
  readonly r5: string;
  readonly r6: string;
  readonly full: string;
  readonly d1: string;
  readonly d2: string;
  readonly d3: string;
  readonly ease: string;
  readonly rail: string;
  readonly sectionList: string;
  readonly row: string;
  readonly rowDense: string;
  readonly control: string;
  readonly controlSm: string;
  readonly controlLg: string;
  readonly urlBar: string;
  readonly statusBar: string;
  readonly titleBar: string;
  readonly editorFont: string;
  readonly editorLine: string;
  readonly 'shadow-popover': string;
  readonly 'shadow-modal': string;
  readonly focus: string;
}

export const darkTokens = {
  ink: '#1b1e26',
  panel: '#15171d',
  elev: '#1b1e26',
  elev2: '#262a36',
  input: '#15171d',
  line: '#303541',
  line2: '#3d4352',
  line3: '#525a6c',
  chalk: '#e4e8f1',
  dim: '#a0a9bc',
  faint: '#a0a9bc',
  ghost: '#4a5162',
  live: '#b2adff',
  machine: '#a3b5ff',
  healthy: '#62dfb5',
  failed: '#ff91a3',
  mock: '#d2a8ff',
  warn: '#ffbc71',
  'live-dim': '#302e50',
  'machine-dim': '#2a3052',
  'healthy-dim': '#173a32',
  'failed-dim': '#482835',
  'mock-dim': '#3c2d52',
  'warn-dim': '#43321d',
  'on-live': '#15171d',
  'control-border': '#737b90',
  ui: "system-ui, 'Inter', 'Segoe UI', Cantarell, Ubuntu, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'JetBrains Mono', monospace",
  ar: "'Noto Sans Arabic', 'Inter', sans-serif",
  'fs-xs': '11px',
  'fs-sm': '12px',
  'fs-base': '13px',
  'fs-md': '13px',
  'fs-lg': '14px',
  'fs-xl': '16px',
  'fs-title': '18px',
  'fs-page': '22px',
  'lh-tight': '1.25',
  'lh-ui': '1.45',
  'lh-ar': '1.7',
  'fw-regular': '400',
  'fw-medium': '500',
  'fw-semibold': '600',
  s1: '2px',
  s2: '4px',
  s3: '6px',
  s4: '8px',
  s5: '10px',
  s6: '12px',
  s7: '14px',
  s8: '18px',
  s9: '22px',
  s10: '28px',
  r1: '6px',
  r2: '7px',
  r3: '8px',
  r4: '9px',
  r5: '13px',
  r6: '13px',
  full: '999px',
  d1: '90ms',
  d2: '140ms',
  d3: '200ms',
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  rail: '80px',
  sectionList: '172px',
  row: '30px',
  rowDense: '26px',
  control: '28px',
  controlSm: '23px',
  controlLg: '34px',
  urlBar: '41px',
  statusBar: '34px',
  titleBar: '56px',
  editorFont: '12px',
  editorLine: '19px',
  'shadow-popover': '0 1px 0 rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
  'shadow-modal': '0 18px 48px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(228, 232, 241, 0.06)',
  focus: '0 0 0 1px var(--md-panel), 0 0 0 3px var(--md-live)',
  solid: '#5951df',
  'solid-hover': '#4840c5',
  'on-solid': '#ffffff',
  'syntax-key': '#a3b5ff',
  'syntax-string': '#7bdcb5',
  'syntax-number': '#ffc07b',
  tabStrip: '41px',
  tree: '234px',
  'shadow-before': 'inset 0 2px 0 var(--md-live)',
  'shadow-edge': 'inset 0 0 0 1px var(--md-live)',
  check: '13px',
  'shadow-tab': 'inset 0 -2px 0 var(--md-live)',
  'shadow-selected': 'inset 2px 0 0 var(--md-live)',
  'shadow-focus': 'inset 0 0 0 2px var(--md-live)',
  'shadow-tour': '0 0 0 100vmax var(--md-scrim)',
  scrim: 'rgba(0, 0, 0, 0.55)',
} as const satisfies DesignTokens;

export const lightTokens = {
  ink: '#f7f8fb',
  panel: '#ffffff',
  elev: '#f7f8fb',
  elev2: '#eef0f6',
  input: '#ffffff',
  line: '#e3e6ee',
  line2: '#d3d8e4',
  line3: '#b9c0d0',
  chalk: '#212635',
  dim: '#60697e',
  faint: '#60697e',
  ghost: '#b7bdcd',
  live: '#514ad8',
  machine: '#4048bd',
  healthy: '#007658',
  failed: '#c4344b',
  mock: '#7440c0',
  warn: '#99530a',
  'live-dim': '#eeedff',
  'machine-dim': '#e9ebfb',
  'healthy-dim': '#e1f7ef',
  'failed-dim': '#ffebef',
  'mock-dim': '#f3ebfd',
  'warn-dim': '#fdf1e3',
  'on-live': '#ffffff',
  'control-border': '#838aa0',
  ui: "system-ui, 'Inter', 'Segoe UI', Cantarell, Ubuntu, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'JetBrains Mono', monospace",
  ar: "'Noto Sans Arabic', 'Inter', sans-serif",
  'fs-xs': '11px',
  'fs-sm': '12px',
  'fs-base': '13px',
  'fs-md': '13px',
  'fs-lg': '14px',
  'fs-xl': '16px',
  'fs-title': '18px',
  'fs-page': '22px',
  'lh-tight': '1.25',
  'lh-ui': '1.45',
  'lh-ar': '1.7',
  'fw-regular': '400',
  'fw-medium': '500',
  'fw-semibold': '600',
  s1: '2px',
  s2: '4px',
  s3: '6px',
  s4: '8px',
  s5: '10px',
  s6: '12px',
  s7: '14px',
  s8: '18px',
  s9: '22px',
  s10: '28px',
  r1: '6px',
  r2: '7px',
  r3: '8px',
  r4: '9px',
  r5: '13px',
  r6: '13px',
  full: '999px',
  d1: '90ms',
  d2: '140ms',
  d3: '200ms',
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  rail: '80px',
  sectionList: '172px',
  row: '30px',
  rowDense: '26px',
  control: '28px',
  controlSm: '23px',
  controlLg: '34px',
  urlBar: '41px',
  statusBar: '34px',
  titleBar: '56px',
  editorFont: '12px',
  editorLine: '19px',
  'shadow-popover': '0 1px 2px rgba(33, 38, 53, 0.06), 0 8px 24px rgba(33, 38, 53, 0.12)',
  'shadow-modal': '0 18px 48px rgba(33, 38, 53, 0.18), 0 0 0 1px rgba(33, 38, 53, 0.08)',
  focus: '0 0 0 1px var(--md-panel), 0 0 0 3px var(--md-live)',
  solid: '#5951df',
  'solid-hover': '#4840c5',
  'on-solid': '#ffffff',
  'syntax-key': '#4048bd',
  'syntax-string': '#00795e',
  'syntax-number': '#ad540c',
  tabStrip: '41px',
  tree: '234px',
  'shadow-before': 'inset 0 2px 0 var(--md-live)',
  'shadow-edge': 'inset 0 0 0 1px var(--md-live)',
  check: '13px',
  'shadow-tab': 'inset 0 -2px 0 var(--md-live)',
  'shadow-selected': 'inset 2px 0 0 var(--md-live)',
  'shadow-focus': 'inset 0 0 0 2px var(--md-live)',
  'shadow-tour': '0 0 0 100vmax var(--md-scrim)',
  scrim: 'rgba(11, 19, 37, 0.33)',
} as const satisfies DesignTokens;
