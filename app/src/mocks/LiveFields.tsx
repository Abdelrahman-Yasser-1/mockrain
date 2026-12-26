import { useMutation } from '@tanstack/react-query';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { DynamicValuesHelp } from '../ui/DynamicValuesHelp';
import { CheckField, JsonField, LimitFields, NamesField, SelectField, TextField, type FormPart } from './FormFields';

const EVENTS = 'Every connected app gets a message when one of these happens. products.* means every change to products, and * means everything, also what your own code sends with ctx.emit.';
const Limits = ({ part }: { part: FormPart }) => (
  <details open={Object.keys(part.form.limits).some((key) => part.problem(`limits.${key}`) !== undefined) || undefined}>
    <summary>Limits</summary>
    <LimitFields part={part} />
  </details>
);

export function SocketFields({ part }: { part: FormPart }) {
  return (
    <>
      <SelectField part={part} name="behavior" label="What it does with a message" options={[['echo', 'Echo: send every message back'], ['rules', 'Rules: reply by what the message says']]} />
      {part.form.behavior === 'rules' ? (
        <JsonField part={part} name="rules" label="WebSocket rules" height={160} hint="The first rule whose match fits replies. A match uses type, jsonPath, equals, contains, startsWith and endsWith, and all that are given must fit. The reply can use {{message.field}}. Set broadcast to send it to everyone. Regular expressions are not supported, because a bad one could freeze the server." />
      ) : null}
      <JsonField part={part} name="onConnect" label="Welcome message" height={90} hint="Optional. It is sent when an app connects: JSON, or text in quotes. Values such as {{uuid}} and {{now}} are filled." />
      <DynamicValuesHelp />
      <TextField part={part} name="on" label="Send these data changes" lines={2} placeholder="products.created, products.updated" hint={EVENTS} />
      <div className="mocks-set-row">
        <TextField part={part} name="subprotocols" label="Subprotocols" placeholder="chat.v1" hint='Names that the app may offer in new WebSocket(url, [...]). To sign in, an app sends ["bearer", token] or ?token=... The engine replies with "bearer", never with the token.' />
        <TextField part={part} name="maxPayloadKb" label="Largest message (KB)" number />
      </div>
      <Limits part={part} />
    </>
  );
}

export function EventsFields({ part }: { part: FormPart }) {
  return (
    <>
      <JsonField part={part} name="script" label="SSE script" height={150} hint="The messages for every app that connects, in order: { event, data, delayMs, repeat }. Use {{seq}}, {{now}} and {{uuid}} in the data. A repeat sends the message several times, each after its delay." />
      <DynamicValuesHelp />
      <TextField part={part} name="on" label="Send these data changes" lines={2} placeholder="products.created, products.updated" hint={EVENTS} />
      <div className="mocks-set-row">
        <TextField part={part} name="retryMs" label="Connect again after (ms)" number hint="How long an app waits before it connects again." />
        <TextField part={part} name="heartbeatMs" label="Heartbeat (ms)" number hint="A small comment is sent this often, so that a proxy keeps a quiet stream open. 0 turns it off." />
      </div>
      <Limits part={part} />
    </>
  );
}

export function GraphqlFields({ backend, part }: { backend: string; part: FormPart }) {
  const api = useApi();
  const { form, setForm, collections } = part;
  const own = form.gqlSource === 'sdl';
  const generate = useMutation({
    mutationFn: () => adminSend<{ sdl: string; resolvers: Record<string, unknown> }>(api, backend, 'POST', '/graphql/generate', {}),
    // Written out as text, the generated schema can be edited, and its resolvers go with it.
    onSuccess: (made) => { setForm((now) => ({ ...now, gqlSource: 'sdl', sdl: made.sdl, resolvers: JSON.stringify(made.resolvers, null, 2) })); },
  });
  return (
    <>
      <SelectField part={part} name="gqlSource" label="Schema" options={[['collections', 'Made from my tables'], ['sdl', 'Written by me (SDL)']]} hint="Made from tables, each one gets a type, queries (products, productsById), mutations (createProduct) and subscriptions (productsCreated). With a schema of your own, each field comes from a resolver that you name below, or is null." />
      <TextField part={part} name="sdl" label={own ? 'GraphQL schema' : 'Extra GraphQL schema'} lines={own ? 12 : 4} placeholder={own ? 'type Query { hello(name: String): String }' : 'extend type Query { hello: String }'} />
      <button type="button" disabled={generate.isPending} onClick={() => { generate.mutate(); }}>Write out the schema of my tables</button>
      <ErrorNote error={generate.error === null ? null : errorMessage(generate.error)} />
      {own ? null : (
        <>
          <NamesField part={part} name="gqlCollections" label="Tables in the schema" about="With none ticked, every table is in it." names={collections.map((item) => item.name)} />
          <TextField part={part} name="gqlHidden" label="Fields left out" lines={2} placeholder="users.email" hint="One table.field on each line." />
        </>
      )}
      <JsonField part={part} name="resolvers" label="GraphQL resolvers" hint='What fills a field: { "Query.hello": { "static": "Hello {{args.name}}" } }, { "Query.items": { "collection": "products", "action": "list" } }, { "Query.x": { "handler": "handlers/x.js" } } or, for a subscription, { "Subscription.shipped": { "event": "orders.shipped" } }.' />
      <TextField part={part} name="requireAuth" label="Operations that need a sign-in" lines={2} placeholder="Mutation.createProduct" hint="One on each line. To protect all of them, tick Needs sign-in below." />
      <CheckField part={part} name="introspection" label="Tell tools about the schema (introspection)" />
      <div className="mocks-set-row">
        <TextField part={part} name="maxDepth" label="Deepest query" number hint="A query with more levels is refused. The questions of tools about the schema do not count." />
        <TextField part={part} name="maxFields" label="Most fields" number hint="A query with more fields is refused. A fragment counts each time it is used." />
      </div>
      <Limits part={part} />
    </>
  );
}
