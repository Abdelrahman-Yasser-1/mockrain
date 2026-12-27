import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import type { FilePreview, FilePreviewRequest } from '../api/admin-api.gen';
import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { ResponseFile } from '../api/types';
import { keys } from '../hooks/lb';

/** How long nothing is typed before the backend makes the file again. */
const WAIT_MS = 300;

/** Whose address the preview is for. The same address always gives the same file, so it is the one that Send uses. */
export type PreviewCall = Readonly<{ backend: string; endpointId: string; method: string; path: string }>;

/**
 * What the backend makes of a file that is not saved. Null while a value is wrong. The last answer stays while the next
 * one is on its way, so the picture does not jump.
 */
export function useFilePreview({ backend, endpointId, method, path }: PreviewCall, file: ResponseFile | null) {
  const api = useApi();
  const wish = file === null ? null : JSON.stringify(file);
  const [settled, settle] = useState(wish);
  useEffect(() => {
    const timer = setTimeout(() => { settle(wish); }, WAIT_MS);
    return () => { clearTimeout(timer); };
  }, [wish]);
  const query = useQuery({
    queryKey: keys.admin(backend, 'file-preview', endpointId, method, path, settled),
    queryFn: () => adminSend<FilePreview>(api, backend, 'POST', '/files/preview', { endpointId, method, path, file: JSON.parse(settled ?? 'null') as unknown } satisfies FilePreviewRequest),
    enabled: settled !== null,
    placeholderData: keepPreviousData,
    // Pictures are large, so only the last few stay.
    gcTime: 30_000,
    retry: false,
  });
  /** The answer is about these values, and not about the ones before them. */
  const current = settled === wish && !query.isPlaceholderData && wish !== null;
  return { file: query.data?.file, problems: current ? (query.data?.problems ?? []) : [], error: current ? query.error : null, busy: wish !== null && (!current || query.isFetching) };
}
