# Sky

The app's values live in `docs/specs/sky/tokens.json`, transcribed from the approved Sky example. TypeScript reads them directly. Keep the CSS declarations in sync with both tones using `tokens.test.ts`. Dark remains the default and the appearance command still saves the preference.

The sky fades into page behind each sheet. The existing ink token is a raised surface for compatibility. Chalk is foreground ink and solid fills primary buttons. Live is violet for links, focus and selected tabs. Geist and Geist Mono load locally from assets/fonts under the SIL Open Font License.
