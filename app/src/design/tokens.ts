import sky from '../../../docs/specs/sky/tokens.json';

/** Keys omit the --md- prefix. */
export type DesignTokens = Readonly<typeof sky.dark>;
export const darkTokens: DesignTokens = sky.dark;
export const lightTokens: DesignTokens = sky.light;
