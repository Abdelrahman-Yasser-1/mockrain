import { describe, expect, it } from 'vitest';

import { addField, schemaFrom, shapeOf, shapeProblem, type Shape } from './requestShape';

const text = (value: unknown) => JSON.stringify(value, null, 2);
const saved = {
  title: 'Search',
  required: ['q', 'page'],
  properties: {
    page: { type: 'integer', minimum: 1, default: 1 },
    q: { type: 'string', description: 'The words', example: 'tea' },
    sort: { enum: ['up', 'down'] },
    when: { type: 'string', format: 'date' },
    deep: { type: 'object', properties: { a: { type: 'number' } } },
  },
  additionalProperties: false,
};
const change = (shape: Shape, name: string, patch: object): Shape => ({ ...shape, rows: shape.rows.map((row) => (row.name === name ? { ...row, ...patch } : row)) });

describe('W3c: the fields of a request, as rows', () => {
  it('reads a schema as rows and writes it back byte for byte', () => {
    const shape = shapeOf(saved);
    expect(shape.rows.map(({ name, type, required, example }) => [name, type, required, example])).toEqual([
      ['page', 'integer', true, '1'], ['q', 'string', true, 'tea'], ['sort', 'other', false, ''], ['when', 'other', false, ''], ['deep', 'object', false, ''],
    ]);
    expect(text(schemaFrom(shape))).toBe(text(saved));
    for (const odd of [{ type: 'array', items: { type: 'string' } }, { $ref: '#/x' }, { type: 'object' }, {}]) expect(text(schemaFrom(shapeOf(odd)))).toBe(text(odd));
    expect(schemaFrom(shapeOf(undefined))).toBeUndefined();
  });

  it('changes only the row that was edited, and keeps its limits and its words', () => {
    const shape = shapeOf(saved);
    expect(text(schemaFrom(change(shape, 'q', { example: 'milk' })))).toBe(text({ ...saved, properties: { ...saved.properties, q: { ...saved.properties.q, example: 'milk' } } }));
    expect(schemaFrom(change(shape, 'page', { example: '2' }))).toMatchObject({ properties: { page: { type: 'integer', minimum: 1, default: 1, example: 2 } } });
    expect(text(schemaFrom(change(shape, 'page', { required: false })))).toBe(text({ ...saved, required: ['q'] }));
    expect(Object.keys((schemaFrom(change(shape, 'q', { name: 'words' })) as typeof saved).properties)).toEqual(['page', 'words', 'sort', 'when', 'deep']);
    expect(schemaFrom(change(shape, 'q', { name: 'words' }))).toMatchObject({ required: ['words', 'page'] });
  });

  it('a new type drops the limits of the old one and keeps its words', () => {
    expect(schemaFrom(change(shapeOf(saved), 'q', { type: 'boolean', example: 'true' }))).toMatchObject({ properties: { q: { type: 'boolean', description: 'The words', example: true } } });
  });

  it('starts from nothing, and is nothing again without fields', () => {
    const one = change(addField(shapeOf(undefined)), '', { name: 'page', type: 'integer', required: true });
    expect(schemaFrom(one)).toEqual({ type: 'object', properties: { page: { type: 'integer' } }, required: ['page'] });
    expect(schemaFrom({ ...one, rows: [] })).toBeUndefined();
    // A schema with settings of its own stays, also without a field.
    expect(schemaFrom({ ...shapeOf(saved), rows: [] })).toEqual({ title: 'Search', properties: {}, additionalProperties: false });
  });

  it('says what is wrong with a row', () => {
    const two = change(addField(addField(shapeOf(undefined))), '', { name: 'a' });
    expect(shapeProblem(addField(shapeOf(undefined)), 'query param')).toBe('Every query param needs a name.');
    expect(shapeProblem(two, 'body field')).toBe('The body field "a" is listed twice.');
    expect(shapeProblem(change(shapeOf(saved), 'page', { example: 'x' }), 'query param')).toBe('The example of "page" is not a whole number.');
    expect(shapeProblem(shapeOf(saved), 'query param')).toBeNull();
  });
});
