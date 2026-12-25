import type { CollectionDef, EndpointDef } from '../api/types';
import { same } from '../hooks/draftMerge';
import { useKeptDraft } from '../hooks/useKeptDraft';
import { draftKeys, isBehind, type FormKept, type ResponsesKept } from './drafts';
import type { RequestKept } from './request';

/** Says that a route was saved again, here or somewhere else, while it has unsaved edits. A save keeps both (T17.W3a). */
export function DraftNotice({ backend, endpoint, collections }: Readonly<{ backend: string; endpoint: EndpointDef; collections: CollectionDef[] }>) {
  const keys = draftKeys(backend, endpoint.id);
  const [form] = useKeptDraft<FormKept>(keys.form);
  const [request] = useKeptDraft<RequestKept>(keys.request);
  const [responses] = useKeptDraft<ResponsesKept>(keys.responses);
  const drafts = { form: form !== null && same(form.base, form.edited) ? null : form, request, responses };
  if (!isBehind(endpoint, drafts, collections)) return null;
  return (
    <p className="mocks-behind" role="status">
      This route was saved again after you started these edits. Your edits are kept on top of it.
    </p>
  );
}
