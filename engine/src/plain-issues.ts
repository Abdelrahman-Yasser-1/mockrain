import type { z } from 'zod';

const NOUNS: Readonly<Record<string, string>> = { string: 'a string', number: 'a number', int: 'a whole number', boolean: 'true or false', array: 'a list', null: 'null' };

/** The error map for a request that breaks its rules: what to send, in words, where Zod names its own types. */
export const plainIssue: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.input === undefined) return 'Required.';
      if (issue.expected === 'object' || issue.expected === 'record') return 'Send a JSON object.';
      return NOUNS[issue.expected] === undefined ? undefined : `Must be ${NOUNS[issue.expected] ?? ''}.`;
    case 'too_small':
      if (issue.origin === 'string') return issue.minimum === 1 ? 'Required.' : `Use at least ${String(issue.minimum)} characters.`;
      return issue.origin === 'number' || issue.origin === 'int' ? `Must be ${issue.inclusive === true ? 'at least' : 'more than'} ${String(issue.minimum)}.` : undefined;
    case 'too_big':
      if (issue.origin === 'string') return `Use at most ${String(issue.maximum)} characters.`;
      return issue.origin === 'number' || issue.origin === 'int' ? `Must be ${issue.inclusive === true ? 'at most' : 'less than'} ${String(issue.maximum)}.` : undefined;
    case 'invalid_value':
      return issue.values.length === 0 ? undefined : `Must be ${issue.values.length === 1 ? '' : 'one of: '}${issue.values.map(String).join(', ')}.`;
    default:
      return undefined;
  }
};
