import { useInitialItem, usePageItem } from '../yard/browserHistory';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import type {
  CurlParse,
  GeneratedCode,
  RunnerCheck,
  RunnerChecksOutcome,
  RunnerExample,
  RunnerExampleSaved,
  RunnerExtract,
  RunnerBodySchema,
  RunnerEnvironment,
  RunnerEnvironmentDefaults,
  RunnerGraphqlSchema,
  RunnerOauthToken,
  RunnerHistoryEntry,
  RunnerFolderSettings,
  RunnerInherited,
  RunnerJunit,
  RunnerMoved,
  RunnerRequest,
  RunnerResponse,
  RunnerRunReport,
  RunnerSavedScenario,
  RunnerSendSettings,
  RunnerTree,
  RunnerVariable,
  SavedRequest,
} from '../api/admin-api.gen';
import { adminGet, adminSend } from '../api/client';
import { useApi, useCapabilities } from '../api/context';
import { atLeast } from '../api/team';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SplitPane } from '../components/SplitPane';
import { TabPanel, Tabs, type TabLabels } from '../components/Tabs';
import { ViewTabs } from '../components/ViewTabs';
import { keys, useAdminQuery } from '../hooks/lb';
import { useSendCommand } from '../hooks/sendCommand';
import { tabBeside, useTabCommands } from '../hooks/tabCommands';
import { useRole } from '../hooks/team';
import { NARROW, useMedia } from '../hooks/useMedia';
import { SIDE_BY_SIDE, useWidth } from '../ui/useWidth';
import { errorMessage } from '../lib/errors';
import type { OauthView } from '../settings/SignInSection';

import { AuthSection } from './AuthSection';
import { inferAuth, NO_AUTH, type AuthState } from './auth';
import { BodyEditor } from './BodyEditor';
import { CodeSheet } from './CodeSheet';
import { mergeRerun, reportFileName } from './runs';
import { authSummary, FolderHeadersNote } from './FolderSettings';
import { FolderView } from './FolderView';
import { findFolder, folderPaths, isUnder, lastName, movedPath, parentOf } from './folders';
import { shortcutLabel } from '../commands/registry';
import { HistoryView } from './HistoryView';
import { HISTORY_ROUTE, useHistory } from './useHistory';
import { RunReport } from './RunReport';
import { checksInput, readyChecks, type TestsOutcome } from './checks';
import { EnvironmentMenu } from './EnvironmentMenu';
import { usageOf, withCopied } from './environments';
import { EnvironmentsEditor, type EnvironmentsHandle } from './EnvironmentsEditor';
import { liveHides, liveKind, liveOpenBody } from './live';
import {
  fingerprint,
  isDirty,
  loadLayout,
  loadListWidth,
  newTab,
  opening,
  saveDrafts,
  saveEnvironment,
  saveLayout,
  saveListWidth,
  suggestedName,
  warningsFor,
  type Drafts,
  type HandedEntry,
  type PaneLayout,
  type RequestTab,
  type Row,
  type RowTable,
} from './model';
import {
  HeadersSection,
  ParamsSection,
  SECTION_NAMES,
  SECTIONS,
  sectionCount,
  type Section,
} from './RequestSections';
import { LIST_START, RequestTree, type ListState } from './RequestTree';
import { ResponsePane, type CopyTarget } from './ResponsePane';
import { SaveDialog } from './SaveDialog';
import { changedSettings, SettingsSection } from './SettingsSection';
import { TestsSection } from './TestsSection';
import { UrlBar } from './UrlBar';
import { useLive } from './useLive';
import './requests.css';

/** The messages pane loads when a live request first opens, so it stays out of the app's first download. */
const LivePane = lazy(() => import('./LivePane').then((module) => ({ default: module.LivePane })));

const TAB_GROUP = 'runner-tabs';
const TAB_LABELS: TabLabels = {
  list: 'Open requests',
  more: 'More open requests',
  close: (title) => `Close ${title}`,
  menu: (title) => `Actions for ${title}`,
  closeTab: 'Close',
  closeOthers: 'Close others',
  closeAll: 'Close all',
  pin: 'Pin',
  unpin: 'Unpin',
  pinnedReason: 'Pinned requests stay open',
  running: 'Sending',
  unsaved: 'Unsaved edits',
};

/** `GET /runner/environments`: the environments (Local first) and the files that could not be read. */
type EnvironmentList = {
  environments: RunnerEnvironment[];
  problems: { name: string; message: string }[];
  /** Where secret values are kept (an older engine leaves it out: the .data folder). */
  secretsIn?: 'keychain' | 'file';
};

type Outcome = {
  response?: RunnerResponse;
  error: string | null;
  /** The error is about a cURL command that was pasted, not about a send. */
  curlFailed?: boolean;
  curlWarnings?: string[];
  tests?: TestsOutcome;
};

/** What is saved to the file: unfinished checks and variables are left out, as the engine would refuse them. */
/** The route that reads or writes one saved request. */
const requestRoute = (path: string): string => `/runner/request?path=${encodeURIComponent(path)}`;

/** A saved request as a tab holds it: the examples stay in the file and out of what the tab writes back. */
function splitSaved(saved: SavedRequest): {
  path: string;
  name: string;
  input: RequestTab['input'];
} {
  const { path, name, ...rest } = saved;
  const input = { ...rest };
  delete input.examples;
  return { path, name, input };
}

function savable(input: RequestTab['input']): RequestTab['input'] {
  const ready = readyChecks(input.checks, input.extract);
  return withTests(input, ready.checks, ready.extract);
}

/** The input with these checks and variables, leaving the fields out when the lists are empty. */
function withTests(
  input: RequestTab['input'],
  checks: readonly RunnerCheck[],
  extract: readonly RunnerExtract[],
): RequestTab['input'] {
  const next = { ...input };
  delete next.checks;
  delete next.extract;
  if (checks.length > 0) next.checks = [...checks];
  if (extract.length > 0) next.extract = [...extract];
  return next;
}

const settingsRoute = (path: string, inherited = false) =>
  `/runner/folder-settings?path=${encodeURIComponent(path)}${inherited ? '&inherited=true' : ''}`;

/** `environment` with the folder variables it lacks added as plain values, so a request's chips show them. */
export function withFolderVariables(
  environment: RunnerEnvironment | undefined,
  name: string,
  variables: Readonly<Record<string, string>> | undefined,
): RunnerEnvironment | undefined {
  if (variables === undefined || Object.keys(variables).length === 0) return environment;
  const own = environment?.variables ?? [];
  const added = Object.entries(variables)
    .filter(([key]) => !own.some((variable) => variable.name === key))
    .map(([key, value]) => ({ name: key, value }));
  return { ...(environment ?? { name }), variables: [...own, ...added] };
}

/**
 * Requests (R1): saved collections on the left, the open requests as tabs, the request line, its parts and the response.
 * `handed` is a request from the History place, which opens in a new tab when the screen opens.
 */
export function RequestsScreen({ backend, handed }: Readonly<{ backend: string; handed?: HandedEntry }>) {
  const api = useApi();
  const capabilities = useCapabilities();
  const queries = useQueryClient();
  const canWrite = atLeast(useRole(), 'editor');
  const tree = useAdminQuery<RunnerTree>(backend, '/runner/requests');
  const environments = useAdminQuery<EnvironmentList>(backend, '/runner/environments');
  const history = useHistory(backend);
  const [start] = useState(() => opening(backend, handed));
  const restored = useInitialItem();
  const [drafts, setDrafts] = useState<Drafts>(() =>
    restored && start.drafts.tabs.some(item => item.id === restored)
      ? { ...start.drafts, active: restored } : start.drafts);
  usePageItem(drafts.active ?? '');
  const [environmentName, pickEnvironment] = useState(start.environment);
  const [section, setSection] = useState<Section>('params');
  const [split, setSplit] = useState(55);
  const [layout, setLayout] = useState<PaneLayout>(() => loadLayout());
  const [work, workWidth] = useWidth();
  /** Below the side-by-side width the response is a tab beside the request (UX-3). */
  const stacked = workWidth !== null && workWidth < SIDE_BY_SIDE;
  const [paneView, setPaneView] = useState<'request' | 'response'>('request');
  /** In a narrow window the list opens over the page, with the button that has its name (T17.W6). */
  const narrow = useMedia(NARROW);
  const [listOpen, setListOpen] = useState(false);
  const [listState, setListState] = useState<ListState>(LIST_START);
  const [listWidth, setListWidth] = useState(() => loadListWidth());
  const changeLayout = (next: PaneLayout) => {
    setLayout(next);
    saveLayout(next);
  };
  const [outcomes, setOutcomes] = useState<Readonly<Record<string, Outcome>>>({});
  const [saving, setSaving] = useState<string | null>(start.saving);
  const [closing, setClosing] = useState<readonly string[] | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  /** The environment that is open in place of the editor, and whether it opened to make a new one. */
  const [managing, setManaging] = useState<Readonly<{ name: string; naming: boolean }> | null>(null);
  const environmentsEditor = useRef<EnvironmentsHandle>(null);
  /** The address takes the focus when the request that Enter asked for is there. */
  const address = useRef<HTMLInputElement>(null);
  const goToAddress = useRef(false);
  /** History (R11) is on show in place of the editor. */
  const [viewing, setViewing] = useState(false);
  /** The collection or folder on show (R10) in place of the editor. */
  const [folderOn, setFolderOn] = useState<string | null>(null);
  /** A tab made from the folder view, and the folder its Save starts in. */
  const [saveFolder, setSaveFolder] = useState<{ tab: string; folder: string }>();

  useEffect(() => {
    saveDrafts(backend, drafts);
  }, [backend, drafts]);
  useEffect(() => {
    saveEnvironment(backend, environmentName);
  }, [backend, environmentName]);

  const list = environments.data?.environments ?? [];
  const environment =
    list.find((item) => item.name === environmentName) ??
    list.find((item) => item.builtIn === true);
  const shownEnvironment = environment?.name ?? environmentName;
  const tab = drafts.tabs.find((item) => item.id === drafts.active);
  const outcome = tab === undefined ? undefined : outcomes[tab.id];
  const folderSettings = useAdminQuery<RunnerFolderSettings>(
    backend,
    settingsRoute(folderOn ?? ''),
    { enabled: folderOn !== null },
  );
  const oauthView = useAdminQuery<OauthView>(backend, '/oauth', {
    enabled: tab?.auth?.kind === 'oauth2',
  });
  const inherited = useAdminQuery<RunnerInherited>(backend, settingsRoute(tab?.path ?? '', true), {
    enabled: tab?.path !== undefined,
  });
  /** The body the endpoint a JSON request goes to expects, from the backend's definition (schema hints, T17.E2). */
  const hinted = tab?.input.request.body?.kind === 'json' ? tab.input.request : undefined;
  const bodyHint = useQuery({
    queryKey: keys.admin(
      backend,
      '/runner/body-schema',
      hinted?.method,
      hinted?.url,
      environment?.name,
    ),
    queryFn: () =>
      adminSend<RunnerBodySchema>(api, backend, 'POST', '/runner/body-schema', {
        request: { method: hinted?.method ?? 'GET', url: hinted?.url ?? '', headers: [] },
        ...(environment === undefined ? {} : { environment: environment.name }),
      }),
    enabled: hinted !== undefined && hinted.url.trim() !== '',
    staleTime: 30_000,
    retry: false,
  });
  /** The environment as a request's chips see it: folder variables fill in what the environment doesn't set. */
  const chipEnvironment = withFolderVariables(
    environment,
    shownEnvironment,
    tab?.path === undefined ? undefined : inherited.data?.variables,
  );

  const update = (id: string, change: (tab: RequestTab) => RequestTab) => {
    setDrafts((previous) => ({
      ...previous,
      tabs: previous.tabs.map((item) => (item.id === id ? change(item) : item)),
    }));
  };
  const setRequest = (request: RunnerRequest, table?: RowTable, rows?: readonly Row[]) => {
    if (tab === undefined) return;
    update(tab.id, (item) => ({
      ...item,
      input: { ...item.input, request },
      ...(table === undefined || rows === undefined
        ? {}
        : { rows: { ...item.rows, [table]: rows } }),
    }));
  };
  const saveMock = async (name: string, replace: boolean): Promise<RunnerSavedScenario> => {
    const response = tab === undefined ? undefined : outcomes[tab.id]?.response;
    if (tab === undefined || response === undefined) throw new Error('Send the request first.');
    const saved = await adminSend<RunnerSavedScenario>(
      api,
      backend,
      'POST',
      '/runner/save-scenario',
      {
        method: tab.input.request.method,
        url: response.url,
        name,
        response: {
          status: response.status,
          headers: response.headers,
          encoding: response.encoding,
          body: response.body,
          truncated: response.truncated,
        },
        ...(replace ? { replace: true } : {}),
      },
    );
    void queries.invalidateQueries({ queryKey: keys.of(backend) });
    return saved;
  };
  /**
   * Each saved tab's examples (R8), as its file has them. They stay out of the tab (and the drafts kept in this browser)
   * because their bodies can be large; a tab restored from the drafts reads them once.
   */
  const [examplesOf, setExamplesOf] = useState<Readonly<Record<string, readonly RunnerExample[]>>>(
    {},
  );
  const tabId = tab?.id;
  const tabPath = tab?.path;
  const examplesKnown = tabId !== undefined && examplesOf[tabId] !== undefined;
  useEffect(() => {
    if (tabId === undefined || tabPath === undefined || examplesKnown) return;
    let current = true;
    adminGet<SavedRequest>(api, backend, requestRoute(tabPath)).then(
      (saved) => {
        if (current) setExamplesOf((previous) => ({ ...previous, [tabId]: saved.examples ?? [] }));
      },
      () => {
        if (current) setExamplesOf((previous) => ({ ...previous, [tabId]: [] }));
      },
    );
    return () => {
      current = false;
    };
  }, [api, backend, tabId, tabPath, examplesKnown]);
  const examples = tab?.path === undefined ? [] : (examplesOf[tab.id] ?? []);
  const saveExample = async (name: string): Promise<RunnerExampleSaved> => {
    const response = tab === undefined ? undefined : outcomes[tab.id]?.response;
    if (tab?.path === undefined || response === undefined)
      throw new Error('Send the request first.');
    const result = await adminSend<RunnerExampleSaved>(
      api,
      backend,
      'PUT',
      `/runner/example?path=${encodeURIComponent(tab.path)}`,
      {
        name,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: response.body,
      },
    );
    setExamplesOf((previous) => ({ ...previous, [tab.id]: result.saved.examples ?? [] }));
    return result;
  };
  const deleteExample = async (name: string): Promise<void> => {
    if (tab?.path === undefined) return;
    const saved = await adminSend<SavedRequest>(
      api,
      backend,
      'DELETE',
      `/runner/example?path=${encodeURIComponent(tab.path)}&name=${encodeURIComponent(name)}`,
    );
    setExamplesOf((previous) => ({ ...previous, [tab.id]: saved.examples ?? [] }));
  };
  const setAuth = (request: RunnerRequest, auth: AuthState) => {
    if (tab === undefined) return;
    update(tab.id, (item) => ({ ...item, input: { ...item.input, request }, auth }));
  };
  const setSettings = (settings: RunnerSendSettings | undefined) => {
    if (tab === undefined) return;
    update(tab.id, (item) => {
      const input = { ...item.input };
      delete input.settings;
      if (settings !== undefined) input.settings = settings;
      return { ...item, input };
    });
  };
  const setTests = (checks: readonly RunnerCheck[], extract: readonly RunnerExtract[]) => {
    if (tab === undefined) return;
    update(tab.id, (item) => ({ ...item, input: withTests(item.input, checks, extract) }));
  };
  const openTab = (next: RequestTab) => {
    setDrafts((previous) => ({ tabs: [...previous.tabs, next], active: next.id }));
  };
  /** Closes what is open in place of the tabs. */
  const showTabs = () => {
    setRun(null);
    setViewing(false);
    setFolderOn(null);
    setManaging(null);
  };
  /** Runs a step that closes the environment that is open. It asks first when that has unsaved edits. */
  const leaveEnvironment = (then: () => void) => {
    setListOpen(false);
    if (environmentsEditor.current === null) then();
    else environmentsEditor.current.leave(then);
  };
  const newRequest = (folder?: string) => {
    const next = newTab();
    if (folder !== undefined) setSaveFolder({ tab: next.id, folder });
    showTabs();
    openTab(next);
    goToAddress.current = true;
  };

  const open = async (summaryPath: string) => {
    showTabs();
    const existing = drafts.tabs.find((item) => item.path === summaryPath);
    if (existing) {
      setDrafts((previous) => ({ ...previous, active: existing.id }));
      return;
    }
    setOpenError(null);
    try {
      const saved = await adminGet<SavedRequest>(
        api,
        backend,
        `/runner/request?path=${encodeURIComponent(summaryPath)}`,
      );
      const { path, name, input } = splitSaved(saved);
      const next = { ...newTab(input, name), path, saved: fingerprint(input) };
      setExamplesOf((previous) => ({ ...previous, [next.id]: saved.examples ?? [] }));
      openTab(next);
    } catch (error) {
      setOpenError(errorMessage(error));
    }
  };

  /** The runs this session made, one per collection or folder, newest first (R10's last run). */
  const [runs, setRuns] = useState<readonly RunnerRunReport[]>([]);
  /** The collection or folder run on show (R13), with its report once it arrives. */
  const [run, setRun] = useState<{
    collection: string;
    report?: RunnerRunReport;
    error?: string;
  } | null>(null);
  const runner = useMutation({
    mutationFn: (input: { collection: string; only?: string[] }) =>
      adminSend<RunnerRunReport>(api, backend, 'POST', '/runner/run', {
        collection: input.collection,
        ...(environment === undefined ? {} : { environment: environment.name }),
        ...(input.only === undefined ? {} : { only: input.only }),
      }),
    onMutate: (input) => {
      setRun((current) =>
        input.only !== undefined && current?.collection === input.collection
          ? {
              collection: current.collection,
              ...(current.report === undefined ? {} : { report: current.report }),
            }
          : { collection: input.collection },
      );
    },
    onSuccess: (report, input) => {
      setRuns((previous) => {
        const base =
          input.only === undefined
            ? undefined
            : previous.find((item) => item.collection === input.collection);
        return [
          base === undefined ? report : mergeRerun(base, report),
          ...previous.filter((item) => item.collection !== input.collection),
        ];
      });
      setRun((current) => {
        if (current?.collection !== input.collection) return current;
        return {
          collection: input.collection,
          report:
            input.only !== undefined && current.report !== undefined
              ? mergeRerun(current.report, report)
              : report,
        };
      });
    },
    onError: (failure, input) => {
      setRun((current) =>
        current?.collection === input.collection
          ? { ...current, error: errorMessage(failure) }
          : current,
      );
    },
  });
  const startRun = (collection: string) => {
    if (!canWrite) return;
    setManaging(null);
    setViewing(false);
    setFolderOn(null);
    runner.mutate({ collection });
  };
  const exportRun = async (kind: 'json' | 'junit'): Promise<string | null> => {
    const report = run?.report;
    if (report === undefined) return null;
    if (kind === 'json')
      return api.saveExport(reportFileName(report), 'json', `${JSON.stringify(report, null, 2)}\n`);
    const { xml } = await adminSend<RunnerJunit>(api, backend, 'POST', '/runner/junit', { report });
    return api.saveExport(reportFileName(report), 'xml', xml);
  };

  /** Opens a send again as a new, unsaved tab with the environment it used, and answers the tab's id. */
  const restore = (entry: RunnerHistoryEntry): string => {
    const next = newTab({ request: entry.request }, suggestedName(entry.request));
    openTab(next);
    showTabs();
    if (entry.environment !== undefined && list.some((item) => item.name === entry.environment))
      pickEnvironment(entry.environment);
    return next.id;
  };
  const showHistory = () => {
    setManaging(null);
    setRun(null);
    setFolderOn(null);
    setViewing(true);
  };
  const showFolder = (path: string) => {
    setManaging(null);
    setRun(null);
    setViewing(false);
    setFolderOn(path);
  };

  const refreshTree = () =>
    queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/requests') });
  /** Keeps open tabs pointing at their files after a rename or move. */
  const followMove = (from: string, to: string) => {
    setDrafts((previous) => ({
      ...previous,
      tabs: previous.tabs.map((item) =>
        item.path !== undefined && isUnder(item.path, from)
          ? { ...item, path: movedPath(item.path, from, to) }
          : item,
      ),
    }));
  };
  const moveEntry = async (from: string, to: string): Promise<void> => {
    await adminSend(api, backend, 'POST', '/runner/move', { from, to });
    followMove(from, to);
    await refreshTree();
  };
  const moveRequest = (from: string, toFolder: string) =>
    moveEntry(from, `${toFolder}/${lastName(from)}`);
  const createFolder = async (path: string): Promise<void> => {
    await adminSend(api, backend, 'POST', '/runner/folders', { path });
    await refreshTree();
  };
  const renameFolder = async (from: string, name: string): Promise<void> => {
    const parent = parentOf(from);
    const to = parent === '' ? name : `${parent}/${name}`;
    await moveEntry(from, to);
    setFolderOn((current) => (current === null ? current : movedPath(current, from, to)));
  };
  const deleteFolder = async (path: string): Promise<void> => {
    await adminSend(
      api,
      backend,
      'DELETE',
      `/runner/folders?path=${encodeURIComponent(path)}&confirm=true`,
    );
    setDrafts((previous) => ({
      ...previous,
      tabs: previous.tabs.map((item) => {
        if (item.path === undefined || !isUnder(item.path, path)) return item;
        const unsaved: { -readonly [Key in keyof RequestTab]: RequestTab[Key] } = { ...item };
        delete unsaved.path;
        delete unsaved.saved;
        return unsaved;
      }),
    }));
    const parent = parentOf(path);
    setFolderOn(parent === '' ? null : parent);
    await refreshTree();
  };
  const duplicateEntry = async (from: string): Promise<string> => {
    const copy = await adminSend<RunnerMoved>(api, backend, 'POST', '/runner/duplicate', { from });
    await refreshTree();
    return copy.path;
  };
  const forgetLocalToken = async (): Promise<void> => {
    await adminSend(api, backend, 'DELETE', '/runner/local-token');
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
  };

  const saveFolderSettings = async (settings: RunnerFolderSettings): Promise<void> => {
    await adminSend(api, backend, 'PUT', '/runner/folder-settings', settings);
    await queries.invalidateQueries({
      predicate: (query) =>
        query.queryKey[1] === backend &&
        typeof query.queryKey[2] === 'string' &&
        query.queryKey[2].startsWith('/runner/folder-settings'),
    });
  };
  const reorderFolder = async (folder: string, order: string[]): Promise<void> => {
    await adminSend(api, backend, 'PUT', '/runner/order', { folder, order });
    await refreshTree();
  };
  const revealEntry = (path: string, kind: 'request' | 'folder'): Promise<void> =>
    api.reveal(backend, kind === 'request' ? { requestFile: path } : { requestFolder: path });
  const saveEnvironmentFile = async (
    name: string,
    variables: RunnerVariable[],
  ): Promise<RunnerEnvironment> => {
    const saved = await adminSend<RunnerEnvironment>(
      api,
      backend,
      'PUT',
      `/runner/environments/${encodeURIComponent(name)}`,
      { variables },
    );
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
    return saved;
  };
  const saveOverrides = async (
    name: string,
    overrides: Record<string, string>,
  ): Promise<RunnerEnvironment> => {
    const saved = await adminSend<RunnerEnvironment>(
      api,
      backend,
      'PUT',
      `/runner/environments/${encodeURIComponent(name)}/overrides`,
      { overrides },
    );
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
    return saved;
  };
  const signInOauth = async (input: {
    client: string;
    user: string;
    scope: string;
  }): Promise<RunnerOauthToken> => {
    const done = await adminSend<RunnerOauthToken>(
      api,
      backend,
      'POST',
      '/runner/oauth2-token',
      input,
    );
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
    return done;
  };
  const saveDefaults = async (
    name: string,
    defaults: RunnerEnvironmentDefaults,
  ): Promise<RunnerEnvironment> => {
    const saved = await adminSend<RunnerEnvironment>(
      api,
      backend,
      'PUT',
      `/runner/environments/${encodeURIComponent(name)}/defaults`,
      defaults,
    );
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
    return saved;
  };
  const removeEnvironmentFile = async (name: string): Promise<void> => {
    await adminSend(api, backend, 'DELETE', `/runner/environments/${encodeURIComponent(name)}`);
    await queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
  };
  /** Puts the values a request's checks copied into the active environment (T17.E5). */
  const copyTo: CopyTarget | undefined =
    !canWrite || environment === undefined
      ? undefined
      : environment.builtIn === true
        ? { environment: environment.name }
        : {
            environment: environment.name,
            save: async (values) => {
              const { variables, added, updated } = withCopied(environment, values);
              await saveEnvironmentFile(environment.name, variables);
              const parts = [
                updated > 0 ? `${String(updated)} updated` : '',
                added > 0 ? `${String(added)} added` : '',
              ].filter((part) => part !== '');
              return `Saved to ${environment.name}: ${parts.join(', ')}.`;
            },
          };
  const live = useLive(backend);
  const send = useMutation({
    mutationFn: (target: RequestTab) =>
      adminSend<RunnerResponse>(api, backend, 'POST', '/runner/send', {
        request: target.input.request,
        ...(target.path === undefined ? {} : { path: target.path }),
        ...(environment === undefined ? {} : { environment: environment.name }),
        ...(target.input.settings === undefined ? {} : { settings: target.input.settings }),
      }),
    onMutate: (target) => {
      setOutcomes((previous) => ({ ...previous, [target.id]: { error: null } }));
    },
    onSuccess: (response, target) => {
      setOutcomes((previous) => ({ ...previous, [target.id]: { response, error: null } }));
      if (response.localToken === 'saved' || response.localToken === 'cleared')
        void queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/environments') });
      const ready = readyChecks(target.input.checks, target.input.extract);
      if (ready.checks.length > 0 || ready.extract.length > 0)
        runChecks.mutate({ id: target.id, response, ...ready });
    },
    onError: (error, target) => {
      setOutcomes((previous) => ({ ...previous, [target.id]: { error: errorMessage(error) } }));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: keys.admin(backend, HISTORY_ROUTE) });
      void queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/cookies') });
    },
  });

  const runChecks = useMutation({
    mutationFn: ({
      response,
      checks,
      extract,
    }: {
      id: string;
      response: RunnerResponse;
      checks: RunnerCheck[];
      extract: RunnerExtract[];
    }) =>
      adminSend<RunnerChecksOutcome>(
        api,
        backend,
        'POST',
        '/runner/checks',
        checksInput(response, checks, extract),
      ),
    onSuccess: (result, { id }) => {
      setOutcomes((previous) => ({
        ...previous,
        [id]: { error: null, ...previous[id], tests: { outcome: result } },
      }));
    },
    onError: (error, { id }) => {
      setOutcomes((previous) => ({
        ...previous,
        [id]: { error: null, ...previous[id], tests: { error: errorMessage(error) } },
      }));
    },
  });

  const write = useMutation({
    mutationFn: ({ target, path }: { target: RequestTab; path: string }) =>
      adminSend<SavedRequest>(
        api,
        backend,
        'PUT',
        `/runner/request?path=${encodeURIComponent(path)}`,
        savable(target.input),
      ),
    onSuccess: (saved, { target }) => {
      const { path, name, input } = splitSaved(saved);
      setExamplesOf((previous) => ({ ...previous, [target.id]: saved.examples ?? [] }));
      update(target.id, (item) => ({ ...item, path, name, input, saved: fingerprint(input) }));
      setSaving(null);
      void queries.invalidateQueries({ queryKey: keys.admin(backend, '/runner/requests') });
    },
  });

  const curl = useMutation({
    mutationFn: ({ command }: { target: RequestTab; command: string }) =>
      adminSend<CurlParse>(api, backend, 'POST', '/runner/parse-curl', { command }),
    onSuccess: (parsed, { target }) => {
      update(target.id, (item) => ({
        ...item,
        input: { ...item.input, request: parsed.request },
        rows: {},
      }));
      setOutcomes((previous) => ({
        ...previous,
        [target.id]: { ...previous[target.id], error: null, curlFailed: false, curlWarnings: parsed.warnings },
      }));
    },
    onError: (error, { target }) => {
      setOutcomes((previous) => ({
        ...previous,
        [target.id]: { ...previous[target.id], error: errorMessage(error), curlFailed: true },
      }));
    },
  });

  /** How the last Copy as cURL went, for the tab it was made on. */
  const [copied, setCopied] = useState<{ id: string; state: 'copying' | 'done' | 'failed' }>();
  const copyCurl = () => {
    // A live request has no cURL form: the Code sheet writes it with a realtime client instead.
    if (
      tab === undefined ||
      tab.input.request.url.trim() === '' ||
      liveKind(tab.input.request.method) !== undefined
    )
      return;
    const id = tab.id;
    setCopied({ id, state: 'copying' });
    adminSend<GeneratedCode>(api, backend, 'POST', '/runner/code', {
      request: tab.input.request,
      target: 'curl',
    })
      .then((generated) => navigator.clipboard.writeText(generated.code))
      .then(
        () => {
          setCopied({ id, state: 'done' });
          window.setTimeout(() => {
            setCopied((current) =>
              current?.id === id && current.state === 'done' ? undefined : current,
            );
          }, 1500);
        },
        () => {
          setCopied({ id, state: 'failed' });
        },
      );
  };

  /** The tab whose Code sheet is open (R12). */
  const [coding, setCoding] = useState<string | null>(null);
  const codingTab = drafts.tabs.find((item) => item.id === coding);
  const openCode = () => {
    if (tab !== undefined && tab.input.request.url.trim() !== '') setCoding(tab.id);
  };

  const save = () => {
    if (tab === undefined || !canWrite) return;
    write.reset();
    if (tab.path === undefined) setSaving(tab.id);
    else write.mutate({ target: tab, path: tab.path });
  };
  const sendNow = () => {
    setPaneView('response');
    if (tab !== undefined && liveKind(tab.input.request.method) !== undefined) {
      const state = live.state(tab.id);
      if (state.session?.state === 'open') live.disconnect(tab.id);
      else if (canWrite && !state.opening && tab.input.request.url.trim() !== '')
        live.connect(
          tab.id,
          liveOpenBody(tab.input.request, environment?.name, tab.input.settings),
        );
      return;
    }
    if (tab !== undefined && canWrite && !send.isPending && tab.input.request.url.trim() !== '')
      send.mutate(tab);
  };

  const close = (ids: readonly string[]) => {
    live.drop(ids);
    setDrafts((previous) => {
      const tabs = previous.tabs.filter((item) => !ids.includes(item.id));
      const index = previous.tabs.findIndex((item) => item.id === previous.active);
      const active = tabs.some((item) => item.id === previous.active)
        ? previous.active
        : (tabs[Math.min(index, tabs.length - 1)]?.id ?? null);
      return { tabs, active };
    });
    setClosing(null);
  };
  const askClose = (ids: readonly string[]) => {
    const unsaved = drafts.tabs.filter((item) => ids.includes(item.id) && isDirty(item));
    if (unsaved.length === 0) close(ids);
    else setClosing(ids);
  };

  /** The tabs show, and nothing asks about them, so ⌘W and ⌃Tab can act on them. */
  const tabsShow = managing === null && run === null && folderOn === null && !viewing && closing === null;
  useTabCommands(tabsShow ? drafts.tabs.length : 0, {
    close: () => {
      if (tab !== undefined && tab.pinned !== true) askClose([tab.id]);
    },
    step: (by) => {
      const next = tabBeside(drafts.tabs.map((item) => item.id), drafts.active, by);
      if (next === null) return;
      setDrafts((previous) => ({ ...previous, active: next }));
    },
  });

  const keyDown = (event: KeyboardEvent) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.altKey &&
      !event.shiftKey &&
      event.code === 'KeyL'
    ) {
      event.preventDefault();
      changeLayout(layout === 'below' ? 'beside' : 'below');
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    if (event.shiftKey) {
      if (event.key.toLowerCase() === 'c') {
        event.preventDefault();
        copyCurl();
      } else if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openCode();
      }
      return;
    }
    if (event.key === 'Enter' && kind === 'websocket') {
      event.preventDefault();
      sendNow();
    } else if (event.key.toLowerCase() === 'y') {
      event.preventDefault();
      leaveEnvironment(showHistory);
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      save();
    }
  };

  // As text, so that the tree draws again only when it changed and not with every letter in a request.
  const editedPaths = drafts.tabs.flatMap((item) => (item.path !== undefined && isDirty(item) ? [item.path] : [])).join('\n');
  const edited = useMemo(() => new Set(editedPaths.split('\n')), [editedPaths]);
  const warnings =
    tab === undefined ? [] : warningsFor(tab.input.request, chipEnvironment, shownEnvironment);
  const savingTab = drafts.tabs.find((item) => item.id === saving);
  const shownFolder = folderOn === null ? undefined : findFolder(tree.data, folderOn);
  const rerunChecks = () => {
    const response = outcome?.response;
    if (tab === undefined || response === undefined) return;
    runChecks.mutate({ id: tab.id, response, ...readyChecks(tab.input.checks, tab.input.extract) });
  };
  const checkingTab = tab !== undefined && runChecks.isPending && runChecks.variables.id === tab.id;
  const auth: AuthState = tab === undefined ? NO_AUTH : (tab.auth ?? inferAuth(tab.input.request));
  const method = tab?.input.request.method ?? '';
  const kind = liveKind(method);
  const liveState = tab === undefined ? undefined : live.state(tab.id);
  // The keys of Routes. The message box of a WebSocket has them too, so there they stay with the page (`keyDown`).
  useSendCommand(tabsShow && tab !== undefined && kind !== 'websocket' ? sendNow : null);
  const openId = tabsShow ? tab?.id : undefined;
  useEffect(() => {
    if (!goToAddress.current || openId === undefined) return;
    goToAddress.current = false;
    address.current?.focus();
  }, [openId]);
  const shownSections = SECTIONS.filter((item) => !liveHides(method, item));
  const part = liveHides(method, section) ? 'params' : section;
  const sections =
    tab === undefined ? null : (
      <ViewTabs
        id="runner-parts"
        label="Request parts"
        tabs={shownSections.map((item) => {
          const holds = sectionCount(
            item,
            tab.input.request,
            auth,
            (tab.input.checks?.length ?? 0) + (tab.input.extract?.length ?? 0),
            changedSettings(tab.input.settings),
          );
          return { id: item, title: holds === '' ? SECTION_NAMES[item] : `${SECTION_NAMES[item]} · ${holds}` };
        })}
        active={part}
        onActivate={(id) => {
          setSection(id as Section);
        }}
        words={{ more: 'More request parts', unsaved: TAB_LABELS.unsaved }}
      >
        {() => (
          <div className="runner-part">
            {(() => {
              const props = {
                request: tab.input.request,
                rows: tab.rows ?? {},
                onChange: setRequest,
              };
              return part === 'params' ? (
                <ParamsSection {...props} />
              ) : part === 'auth' ? (
                <>
                  {auth.kind === 'none' &&
                    inherited.data?.auth !== undefined &&
                    inherited.data.authFrom !== undefined && (
                      <p className="runner-muted" role="note">
                        With no auth of its own, this request uses {inherited.data.authFrom}&apos;s:{' '}
                        {authSummary(inherited.data.auth)}
                      </p>
                    )}
                  {auth.kind === 'none' &&
                    inherited.data?.auth === undefined &&
                    environment?.auth !== undefined && (
                      <p className="runner-muted" role="note">
                        With no auth of its own or from its folders, this request uses the{' '}
                        {environment.name} environment&apos;s: {authSummary(environment.auth)}
                      </p>
                    )}
                  <AuthSection
                    key={`${tab.id}-auth`}
                    request={tab.input.request}
                    auth={auth}
                    onChange={setAuth}
                    oauth={{
                      clients:
                        oauthView.data === undefined
                          ? undefined
                          : oauthView.data.enabled
                            ? oauthView.data.clients
                            : [],
                      canWrite,
                      signIn: signInOauth,
                    }}
                  />
                </>
              ) : part === 'headers' ? (
                <>
                  <FolderHeadersNote
                    headers={inherited.data?.headers}
                    own={tab.input.request.headers}
                    {...(environment === undefined ? {} : { environment })}
                  />
                  <HeadersSection {...props} />
                </>
              ) : part === 'settings' ? (
                <SettingsSection
                  key={`${tab.id}-settings`}
                  settings={tab.input.settings}
                  onChange={setSettings}
                />
              ) : part === 'tests' ? (
                <TestsSection
                  checks={tab.input.checks ?? []}
                  extract={tab.input.extract ?? []}
                  onChange={setTests}
                  running={checkingTab}
                  {...(outcome?.response === undefined ? {} : { onRun: rerunChecks })}
                />
              ) : (
                <BodyEditor
                  key={tab.id}
                  {...props}
                  {...(bodyHint.data === undefined ? {} : { bodyHint: bodyHint.data })}
                  introspect={(request) =>
                    adminSend<RunnerGraphqlSchema>(api, backend, 'POST', '/runner/graphql-schema', {
                      request,
                      ...(environment === undefined ? {} : { environment: environment.name }),
                    })
                  }
                />
              );
            })()}
          </div>
        )}
      </ViewTabs>
    );

  const layoutToggle = stacked ? null : (
    <button
      type="button"
      className="runner-layout"
      aria-label="Response below"
      aria-pressed={layout === 'below'}
      onClick={() => {
        changeLayout(layout === 'below' ? 'beside' : 'below');
      }}
      title={`Response ${layout === 'below' ? 'beside' : 'below'} the request (${shortcutLabel({ key: 'L', alt: true })})`}
    >
      Below
    </button>
  );
  const responsePane =
    tab === undefined ? null : kind !== undefined && liveState !== undefined ? (
      <Suspense fallback={null}>
        <LivePane
          kind={kind}
          live={liveState}
          {...(layoutToggle === null ? {} : { layoutToggle })}
          {...(canWrite
            ? {
                onSend: (text: string) => live.send(tab.id, text),
              }
            : {})}
          onClear={() => {
            live.clear(tab.id);
          }}
        />
      </Suspense>
    ) : (
      <ResponsePane
        {...(layoutToggle === null ? {} : { layoutToggle })}
        response={outcome?.response}
        error={outcome?.error ?? null}
        errorTitle={outcome?.curlFailed === true ? 'The cURL command could not be read' : 'No response'}
        sending={send.isPending && send.variables.id === tab.id}
        method={tab.input.request.method}
        tests={outcome?.tests}
        checking={checkingTab}
        hasChecks={(tab.input.checks?.length ?? 0) + (tab.input.extract?.length ?? 0) > 0}
        copyTo={copyTo}
        jar={{ backend, canEdit: canWrite }}
        {...(canWrite ? { saveMock } : {})}
        {...(tab.path === undefined
          ? {}
          : {
              requestName: tab.name,
              examples,
              ...(canWrite ? { saveExample, deleteExample } : {}),
            })}
      />
    );
  const environmentShown = (name: string, naming = false) => {
    setListOpen(false);
    if (environmentsEditor.current !== null) {
      if (naming) environmentsEditor.current.create();
      else environmentsEditor.current.show(name);
      return;
    }
    showTabs();
    setManaging({ name, naming });
  };
  const working = managing === null && run === null && (folderOn === null || shownFolder === undefined) && !viewing;
  const bar =
    !narrow && !working ? null : (
      <div className="runner-top">
        {narrow ? (
          <button
            type="button"
            className="ghost runner-list-button"
            aria-expanded={listOpen}
            aria-controls={listOpen ? 'runner-list' : undefined}
            onClick={() => {
              setListOpen(!listOpen);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" /></svg>
            Saved requests
          </button>
        ) : null}
        {working ? (
          <>
            {drafts.tabs.length > 0 && (
              <Tabs
                id={TAB_GROUP}
                variant="underline"
                tabs={drafts.tabs.map((item) => ({
                  id: item.id,
                  title: item.name,
                  icon: (
                    <span className="sky-method" data-method={item.input.request.method}>
                      {item.input.request.method}
                    </span>
                  ),
                  dirty: item.path !== undefined && isDirty(item),
                  running: send.isPending && send.variables.id === item.id,
                  ...(item.pinned === true ? { pinned: true } : {}),
                }))}
                activeId={drafts.active}
                labels={TAB_LABELS}
                onActivate={(id) => {
                  setDrafts((previous) => ({ ...previous, active: id }));
                }}
                onClose={askClose}
                onPin={(id, pinned) => {
                  update(id, (item) => ({ ...item, pinned }));
                }}
                onReorder={(ids) => {
                  setDrafts((previous) => ({
                    ...previous,
                    tabs: ids.flatMap((id) => previous.tabs.filter((item) => item.id === id)),
                  }));
                }}
              />
            )}
            <EnvironmentMenu
              environments={list}
              active={shownEnvironment}
              problems={environments.data?.problems ?? []}
              onPick={pickEnvironment}
              onManage={() => {
                setListState((previous) => ({ ...previous, mode: 'environments' }));
                environmentShown(shownEnvironment);
              }}
            />
          </>
        ) : null}
      </div>
    );
  const moveInList = (from: string, toFolder: string) => {
    setOpenError(null);
    moveRequest(from, toFolder).catch((failure: unknown) => {
      setOpenError(`Could not move ${lastName(from)}: ${errorMessage(failure)}`);
    });
  };
  const duplicateInList = (path: string) => {
    setOpenError(null);
    duplicateEntry(path).catch((failure: unknown) => {
      setOpenError(`Could not duplicate ${lastName(path)}: ${errorMessage(failure)}`);
    });
  };
  const revealInList = (path: string, what: 'request' | 'folder') => {
    setOpenError(null);
    revealEntry(path, what).catch((failure: unknown) => {
      setOpenError(`Could not show ${lastName(path)}: ${errorMessage(failure)}`);
    });
  };
  return (
    <div className="runner" onKeyDown={keyDown}>
      <RequestTree
        tree={tree.data}
        environments={list}
        activeEnvironment={shownEnvironment}
        shownEnvironment={managing?.name ?? null}
        current={tabsShow ? (tab?.path ?? null) : null}
        currentFolder={folderOn}
        edited={edited}
        canWrite={canWrite}
        error={tree.error === null ? null : errorMessage(tree.error)}
        onRetry={() => tree.refetch()}
        state={listState}
        onState={(change) => {
          setListState((previous) => ({ ...previous, ...change }));
        }}
        width={listWidth}
        onWidth={(width) => {
          setListWidth(width);
          saveListWidth(width);
        }}
        {...(narrow
          ? {
              over: {
                open: listOpen,
                onClose: () => {
                  setListOpen(false);
                },
              },
            }
          : {})}
        onOpen={(path, focus) => {
          leaveEnvironment(() => {
            // The request that is already on show has the address to go to.
            if (focus && tabsShow && tab?.path === path) address.current?.focus();
            else goToAddress.current = focus;
            void open(path);
          });
        }}
        onFolder={(path) => {
          leaveEnvironment(() => {
            showFolder(path);
          });
        }}
        onNew={(folder) => {
          leaveEnvironment(() => {
            newRequest(folder);
          });
        }}
        onHistory={() => {
          leaveEnvironment(showHistory);
        }}
        onEnvironment={environmentShown}
        onNewEnvironment={() => {
          environmentShown(shownEnvironment, true);
        }}
        onRun={(path) => {
          leaveEnvironment(() => {
            startRun(path);
          });
        }}
        onMove={moveInList}
        onDuplicate={duplicateInList}
        onReveal={capabilities.reveal ? revealInList : undefined}
      />
      <div className="runner-main">
        {openError === null ? null : (
          <p role="alert" className="runner-error runner-open-error">
            {openError}
          </p>
        )}
        {bar}
        {managing !== null ? (
          <EnvironmentsEditor
            ref={environmentsEditor}
            naming={managing.naming}
            onShown={(name) => {
              setManaging({ name, naming: false });
            }}
            environments={list}
            active={shownEnvironment}
            initial={managing.name}
            canWrite={canWrite}
            {...(environments.data?.secretsIn !== undefined
              ? { secretsIn: environments.data.secretsIn }
              : {})}
            usage={usageOf(drafts.tabs.map((item) => item.input.request))}
            save={saveEnvironmentFile}
            remove={removeEnvironmentFile}
            onSetActive={pickEnvironment}
            forgetToken={forgetLocalToken}
            saveOverrides={saveOverrides}
            saveDefaults={saveDefaults}
            onClose={() => {
              setManaging(null);
            }}
          />
        ) : run !== null ? (
          <RunReport
            dir={backend}
            report={run.report}
            {...(runner.isPending ? { running: run.collection } : {})}
            {...(run.error === undefined ? {} : { error: run.error })}
            canWrite={canWrite}
            onRerun={(only) => {
              runner.mutate({ collection: run.collection, only });
            }}
            onExport={exportRun}
            onOpen={(path) => {
              void open(path);
            }}
            onClose={() => {
              setRun(null);
            }}
          />
        ) : folderOn !== null && shownFolder !== undefined ? (
          <FolderView
            key={shownFolder.path}
            folder={shownFolder}
            runs={runs}
            folders={folderPaths(tree.data)}
            siblings={(parentOf(shownFolder.path) === ''
              ? (tree.data?.collections ?? [])
              : (findFolder(tree.data, parentOf(shownFolder.path))?.folders ?? [])
            )
              .map((item) => item.name)
              .filter((name) => name !== shownFolder.name)}
            canWrite={canWrite}
            onOpenRequest={(path) => {
              void open(path);
            }}
            onOpenFolder={showFolder}
            onNewRequest={() => {
              newRequest(shownFolder.path);
            }}
            onRun={() => {
              startRun(shownFolder.path);
            }}
            onNewFolder={(name) => createFolder(`${shownFolder.path}/${name}`)}
            onRename={(name) => renameFolder(shownFolder.path, name)}
            onMove={moveRequest}
            onDelete={() => deleteFolder(shownFolder.path)}
            onDuplicate={duplicateEntry}
            onReorder={(order) => reorderFolder(shownFolder.path, order)}
            settings={folderSettings.data}
            onSaveSettings={saveFolderSettings}
            {...(capabilities.reveal ? { onReveal: revealEntry } : {})}
            onClose={() => {
              setFolderOn(null);
            }}
          />
        ) : viewing ? (
          <HistoryView
            entries={history.entries ?? []}
            canWrite={canWrite}
            onRestore={restore}
            onSave={(entry) => {
              write.reset();
              setSaving(restore(entry));
            }}
            copyCurl={history.copyCurl}
            onClear={history.clear}
            onClose={() => {
              setViewing(false);
            }}
          />
        ) : (
          <div className="runner-work" ref={work}>
            {tab === undefined ? (
              <div className="runner-empty">
                <h2>No request open</h2>
                {canWrite ? (
                  <p>
                    Open a saved request from the list, or start a new one. Requests are sent by this
                    backend's engine, so CORS does not apply.
                  </p>
                ) : (
                  <p>Open a saved request from the list to inspect its method, URL and settings.</p>
                )}
                {canWrite && (
                  <button type="button" className="primary" onClick={() => { newRequest(); }}>
                    New request
                  </button>
                )}
              </div>
            ) : (
              <TabPanel groupId={TAB_GROUP} tabId={tab.id} active>
                {warnings.length > 0 && (
                  <ul className="runner-warnings" aria-label="Before you send">
                    {warnings.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                )}
                {outcome?.curlWarnings !== undefined && outcome.curlWarnings.length > 0 && (
                  <div className="runner-note" role="status">
                    <p>Read from the pasted cURL command, leaving out:</p>
                    <ul>
                      {outcome.curlWarnings.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {write.error !== null && saving === null && (
                  <p role="alert">{errorMessage(write.error)}</p>
                )}
                {stacked ? (
                  <div className="runner-stacked">
                    <ViewTabs
                      id="runner-panes"
                      label="Request and response"
                      tabs={[
                        { id: 'request', title: 'Request' },
                        { id: 'response', title: 'Response' },
                      ]}
                      active={paneView}
                      onActivate={(id) => {
                        setPaneView(id === 'response' ? 'response' : 'request');
                      }}
                      words={{ more: 'Request and response', unsaved: TAB_LABELS.unsaved }}
                    >
                      {(id) => (id === 'request' ? sections : responsePane)}
                    </ViewTabs>
                  </div>
                ) : (
                  <div className="runner-split">
                    <SplitPane
                      label="Request and response"
                      orientation={layout === 'below' ? 'vertical' : 'horizontal'}
                      first={sections}
                      second={responsePane}
                      size={split}
                      minSize={30}
                      maxSize={75}
                      defaultSize={55}
                      onChange={setSplit}
                    />
                  </div>
                )}
                <UrlBar
                  method={tab.input.request.method}
                  url={tab.input.request.url}
                  urlRef={address}
                  environment={chipEnvironment}
                  environmentName={shownEnvironment}
                  sending={send.isPending && send.variables.id === tab.id}
                  canSend={canWrite}
                  canSave={canWrite}
                  dirty={isDirty(tab)}
                  onMethod={(method) => {
                    setRequest({ ...tab.input.request, method });
                  }}
                  onUrl={(url) => {
                    setRequest({ ...tab.input.request, url });
                  }}
                  onCurl={(command) => {
                    curl.mutate({ target: tab, command });
                  }}
                  onSend={sendNow}
                  onSave={save}
                  onCopyCurl={copyCurl}
                  copied={copied?.id === tab.id ? copied.state : undefined}
                  onCode={openCode}
                  live={
                    kind === undefined
                      ? undefined
                      : liveState?.opening === true
                        ? 'opening'
                        : liveState?.session?.state === 'open'
                          ? 'open'
                          : 'idle'
                  }
                />
              </TabPanel>
            )}
          </div>
        )}
      </div>
      {savingTab !== undefined && (
        <SaveDialog
          tree={tree.data}
          {...(saveFolder?.tab === savingTab.id ? { folder: saveFolder.folder } : {})}
          suggested={
            savingTab.name === 'New request'
              ? suggestedName(savingTab.input.request)
              : savingTab.name
          }
          busy={write.isPending}
          error={write.error === null ? null : errorMessage(write.error)}
          onSave={(path) => {
            write.mutate({ target: savingTab, path });
          }}
          onClose={() => {
            setSaving(null);
            write.reset();
          }}
        />
      )}
      {codingTab !== undefined && (
        <CodeSheet
          title={`${codingTab.input.request.method} ${codingTab.name}`}
          request={codingTab.input.request}
          environment={environment}
          generate={(request, target) =>
            adminSend<GeneratedCode>(api, backend, 'POST', '/runner/code', { request, target })
          }
          onClose={() => {
            setCoding(null);
          }}
        />
      )}
      <ConfirmDialog
        open={closing !== null}
        title="Close without saving?"
        description="The unsaved edits in the requests you're closing will be lost."
        confirmLabel="Close"
        cancelLabel="Keep open"
        danger
        onConfirm={() => {
          if (closing !== null) close(closing);
        }}
        onCancel={() => {
          setClosing(null);
        }}
      />
    </div>
  );
}
