/** Studio 2 tokens (T17.S1), on the Night Yard names (amendment 64). Keys omit the --md- CSS prefix; values use the same CSS syntax. */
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
  /** Page titles (T17.S2b): 29 px in a wide window, down to 22 px in a narrow one. */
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
  ink: '#10121d',
  panel: '#171925',
  elev: '#1e2130',
  elev2: '#262a3b',
  input: '#131521',
  line: 'rgba(242, 243, 255, 0.08)',
  line2: 'rgba(242, 243, 255, 0.14)',
  line3: 'rgba(242, 243, 255, 0.22)',
  chalk: '#f2f3ff',
  dim: '#a5aec6',
  faint: '#9aa3bb',
  ghost: '#3d4258',
  live: '#b2b4ff',
  machine: '#80baff',
  healthy: '#65dfba',
  failed: '#ff90a3',
  mock: '#d2a8ff',
  warn: '#ffce76',
  'live-dim': 'rgba(178, 180, 255, 0.14)',
  'machine-dim': 'rgba(128, 186, 255, 0.14)',
  'healthy-dim': 'rgba(101, 223, 186, 0.13)',
  'failed-dim': 'rgba(255, 144, 163, 0.13)',
  'mock-dim': 'rgba(210, 168, 255, 0.12)',
  'warn-dim': 'rgba(255, 206, 118, 0.13)',
  'on-live': '#191e33',
  'control-border': '#6b7290',
  ui: "'Inter', -apple-system, 'Segoe UI', 'Cantarell', 'Ubuntu', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  ar: "'Noto Sans Arabic', 'Inter', sans-serif",
  'fs-xs': '11px',
  'fs-sm': '12px',
  'fs-base': '13px',
  'fs-md': '13.5px',
  'fs-lg': '14px',
  'fs-xl': '16px',
  'fs-title': '18px',
  'fs-page': 'clamp(22px, 2.3vw, 29px)',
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
  r1: '5px',
  r2: '8px',
  r3: '9px',
  r4: '10px',
  r5: '12px',
  r6: '16px',
  full: '999px',
  d1: '90ms',
  d2: '140ms',
  d3: '200ms',
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  rail: '64px',
  sectionList: '172px',
  row: '30px',
  rowDense: '26px',
  control: '28px',
  controlSm: '23px',
  controlLg: '34px',
  urlBar: '32px',
  statusBar: '26px',
  titleBar: '46px',
  editorFont: '11.5px',
  editorLine: '19px',
  'shadow-popover': '0 1px 0 rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
  'shadow-modal': '0 18px 48px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(242, 243, 255, 0.06)',
  focus: '0 0 0 1px var(--md-ink), 0 0 0 3px rgba(178, 180, 255, 0.5)',
} as const satisfies DesignTokens;

export const lightTokens = {
  ink: '#f5f6fa',
  panel: '#ffffff',
  elev: '#f8f9fc',
  elev2: '#eceef5',
  input: '#ffffff',
  line: 'rgba(25, 30, 51, 0.1)',
  line2: 'rgba(25, 30, 51, 0.17)',
  line3: 'rgba(25, 30, 51, 0.27)',
  chalk: '#191e33',
  dim: '#606982',
  faint: '#5f6880',
  ghost: '#b7bdcd',
  live: '#4944d4',
  machine: '#205ac3',
  healthy: '#087660',
  failed: '#bd3653',
  mock: '#7440c0',
  warn: '#8f5d09',
  'live-dim': 'rgba(73, 68, 212, 0.1)',
  'machine-dim': 'rgba(32, 90, 195, 0.1)',
  'healthy-dim': 'rgba(8, 118, 96, 0.1)',
  'failed-dim': 'rgba(189, 54, 83, 0.1)',
  'mock-dim': 'rgba(116, 64, 192, 0.1)',
  'warn-dim': 'rgba(143, 93, 9, 0.1)',
  'on-live': '#ffffff',
  'control-border': '#838aa0',
  ui: "'Inter', -apple-system, 'Segoe UI', 'Cantarell', 'Ubuntu', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  ar: "'Noto Sans Arabic', 'Inter', sans-serif",
  'fs-xs': '11px',
  'fs-sm': '12px',
  'fs-base': '13px',
  'fs-md': '13.5px',
  'fs-lg': '14px',
  'fs-xl': '16px',
  'fs-title': '18px',
  'fs-page': 'clamp(22px, 2.3vw, 29px)',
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
  r1: '5px',
  r2: '8px',
  r3: '9px',
  r4: '10px',
  r5: '12px',
  r6: '16px',
  full: '999px',
  d1: '90ms',
  d2: '140ms',
  d3: '200ms',
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  rail: '64px',
  sectionList: '172px',
  row: '30px',
  rowDense: '26px',
  control: '28px',
  controlSm: '23px',
  controlLg: '34px',
  urlBar: '32px',
  statusBar: '26px',
  titleBar: '46px',
  editorFont: '11.5px',
  editorLine: '19px',
  'shadow-popover': '0 1px 2px rgba(25, 30, 51, 0.06), 0 8px 24px rgba(25, 30, 51, 0.12)',
  'shadow-modal': '0 18px 48px rgba(25, 30, 51, 0.18), 0 0 0 1px rgba(25, 30, 51, 0.08)',
  focus: '0 0 0 1px var(--md-panel), 0 0 0 3px rgba(73, 68, 212, 0.45)',
} as const satisfies DesignTokens;
