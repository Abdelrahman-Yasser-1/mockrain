import { z } from 'zod';

import type { ErrorStatusSettings } from '../shared/admin-api.ts';
import { CollectionSchema, ContentTypeSchema, FieldSchema } from '../schema.ts';
import { admin, defineTool, ToolError, type McpTool } from './define.ts';

/** Checks a part of backend.json before it is sent, so the agent reads which field is wrong. */
function checked(schema: z.ZodType, value: unknown, what: string): void {
  const result = schema.safeParse(value);
  if (result.success) return;
  throw new ToolError(`${what} is not valid:\n${result.error.issues.slice(0, 20).map((issue) => `${issue.path.join('.') || '(all)'}: ${issue.message}`).join('\n')}`);
}

const part = z.record(z.string(), z.unknown());
const invalidStatus = z.union([z.literal(400), z.literal(422)]);
const loginFailureStatus = z.union([z.literal(400), z.literal(401)]);

/** What endpoints stand on: tables, their fields, content types, and the statuses of error replies. */
export const STRUCTURE_TOOLS: readonly McpTool[] = [
  defineTool({
    name: 'create_collection',
    title: 'Add a table',
    description:
      'Adds a table (a data collection) with its fields and, if you like, first rows in seed. Then add endpoints of type "crud" to read and change it. When each signed-in person has rows of their own, add a number field for the person\'s id and name it as ownerField in those endpoints. Call get_docs with topic "collections" for the fields.',
    scope: 'write',
    input: { collection: part.describe('The table JSON: name, fields (each with a name and a type) and an optional seed list of rows.') },
    async run({ api }, { collection }) {
      checked(CollectionSchema, collection, 'The table');
      await admin(api, 'POST', '/collections', collection);
      return { summary: `Added the table ${String(collection.name)}.`, data: await admin(api, 'GET', `/collections/${encodeURIComponent(String(collection.name))}`) };
    },
  }),
  defineTool({
    name: 'add_collection_field',
    title: 'Add a field to a table',
    description: 'Adds one field to a table that exists, such as "read" for notifications. Rows that are already there get the default, so a required field needs one.',
    scope: 'write',
    input: {
      collection: z.string().min(1).max(200).describe('The table name.'),
      field: part.describe('The field JSON: name, type, and optionally required, default and unique.'),
    },
    async run({ api }, { collection, field }) {
      checked(FieldSchema, field, 'The field');
      const answer = await admin(api, 'POST', `/collections/${encodeURIComponent(collection)}/fields`, field);
      return { summary: `Added ${String(field.name)} to ${collection}.`, data: answer };
    },
  }),
  defineTool({
    name: 'create_content_type',
    title: 'Add a content type',
    description:
      'Adds a kind of content, such as help articles, that the app reads at /content/<name> without signing in. With localized: true an entry has values for each language, and ?locale=ar picks one; a missing translation shows the default language. Then write entries with upsert_entry and publish_entry. Call get_docs with topic "contentTypes" for the fields.',
    scope: 'write',
    input: { content_type: part.describe('The content type JSON: name, fields, and localized for several languages.') },
    async run({ api }, { content_type: type }) {
      checked(ContentTypeSchema, type, 'The content type');
      const answer = await admin(api, 'POST', '/content/types', type);
      return { summary: `Added the content type ${String(type.name)}.`, data: answer };
    },
  }),
  defineTool({
    name: 'set_error_status',
    title: 'Set the status of error replies',
    description:
      'Picks the statuses the app expects. invalid_status is for a request with wrong fields or a taken value: 422 or 400, and null for the defaults (400, and 409 for a taken value). login_failure_status is for a wrong username or password: 401 or 400, and null for the default (400). One left out keeps its value.',
    scope: 'write',
    input: { invalid_status: invalidStatus.nullable().optional().describe('422, 400 or null.'), login_failure_status: loginFailureStatus.nullable().optional().describe('401, 400 or null.') },
    async run({ api }, { invalid_status: invalid, login_failure_status: login }) {
      if (invalid === undefined && login === undefined) throw new ToolError('Send invalid_status, login_failure_status or both.');
      const current = (await admin(api, 'GET', '/settings/responses')) as Record<string, unknown>;
      const saved = (await admin(api, 'PUT', '/settings/responses', { ...current, ...(invalid === undefined ? {} : { invalidStatus: invalid }), ...(login === undefined ? {} : { loginFailureStatus: login }) })) as ErrorStatusSettings;
      return { summary: 'Saved the statuses of error replies.', data: { invalid_status: saved.invalidStatus ?? null, login_failure_status: saved.loginFailureStatus ?? null } };
    },
  }),
];
