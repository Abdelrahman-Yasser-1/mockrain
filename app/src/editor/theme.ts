import { darkTokens, lightTokens } from '../design/tokens';

/** Monaco gives brackets one of these by their depth. The option that turns it off can be undone when an editor opens. */
type BracketColour = `editorBracketHighlight.foreground${1 | 2 | 3 | 4 | 5 | 6}`;

interface EditorTheme {
  base: 'vs' | 'vs-dark';
  inherit: boolean;
  rules: { token: string; foreground: string }[];
  colors: Record<'editor.background' | 'editor.foreground' | 'editorGutter.background' | 'editorLineNumber.foreground' | 'editorLineNumber.activeForeground' | 'editor.lineHighlightBorder' | 'editorCursor.foreground' | BracketColour, string>;
}

/** The colours of the app for the JSON editor. Monaco takes plain colours only, so they come from the token file. */
export function editorTheme(dark: boolean): EditorTheme {
  const tokens = dark ? darkTokens : lightTokens;
  // A rule has its colour without the #.
  const rule = (token: string, colour: string): { token: string; foreground: string } => ({ token, foreground: colour.slice(1) });
  return {
    base: dark ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      rule('string.key.json', tokens['syntax-key']),
      rule('string.value.json', tokens['syntax-string']),
      rule('number', tokens['syntax-number']),
      rule('keyword.json', tokens['syntax-number']),
    ],
    colors: {
      'editor.background': tokens.panel,
      'editor.foreground': tokens.chalk,
      'editorGutter.background': tokens.panel,
      'editorLineNumber.foreground': tokens.dim,
      'editorLineNumber.activeForeground': tokens.chalk,
      'editor.lineHighlightBorder': tokens.line,
      'editorCursor.foreground': tokens.live,
      'editorBracketHighlight.foreground1': tokens.chalk,
      'editorBracketHighlight.foreground2': tokens.chalk,
      'editorBracketHighlight.foreground3': tokens.chalk,
      'editorBracketHighlight.foreground4': tokens.chalk,
      'editorBracketHighlight.foreground5': tokens.chalk,
      'editorBracketHighlight.foreground6': tokens.chalk,
    },
  };
}
