import type { Definition, EndpointDef } from '../api/types';
import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { isImageFormat } from './responseFile';
import { useNormalExample } from './useExample';

/** What the app gets from the route as the form describes it now, before it is saved (T17.N7). */
export function RoutePreview({ backend, definition, route }: { backend: string; definition: Definition; route: EndpointDef | null }) {
  const { example, error } = useNormalExample(backend, route ?? { id: '', type: 'static', method: 'GET', path: '/' }, definition, []);
  if (route !== null && (route.type === 'websocket' || route.type === 'sse')) return null;
  return (
    <section className="mocks-preview" aria-label="What your app gets">
      <h3 className="mocks-label">What your app gets</h3>
      {error !== null ? (
        <ErrorNote error={errorMessage(error)} />
      ) : route === null ? (
        <p className="mocks-muted">Correct the JSON to see it here.</p>
      ) : example !== undefined ? (
        <pre tabIndex={0}>{JSON.stringify(example, null, 2)}</pre>
      ) : (
        <p className="mocks-muted">
          {route.type === 'crud'
            ? 'No row of the table fits, so there is no example. Add rows in Data.'
            : route.type === 'handler'
              ? 'Your code decides. Save the route, then send a request to see it.'
              : route.type === 'download'
                ? 'The bytes of the stored file.'
                : route.type === 'static' && route.file !== undefined
                  ? `${isImageFormat(route.file.format) ? 'An image' : 'A document'} that the backend makes. Mock response shows it.`
                  : 'No body.'}
        </p>
      )}
    </section>
  );
}
