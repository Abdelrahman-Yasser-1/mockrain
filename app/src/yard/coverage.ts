/**
 * Coverage of the old backend view (T17.D5): every tab that `shell/BackendView` mounted and every section of the old
 * Settings tab, with the Night Yard screen ID (`docs/specs/backend-app-v2/designs/screen-ids-night-yard.md`) and the
 * component that now hosts it. `coverage.test.tsx` opens the window and finds each home, so a feature that loses its
 * home fails the test. `shell/BackendView` and most of `tabs/` are deleted now; each `source` stays as the record of
 * where the feature lived, and the few `tabs/` files still in the tree are the ones Night Yard screens still use.
 *
 * A home is found by a probe: an accessible role and name (as Testing Library's `getByRole` takes them), or a settings
 * row by its label. `steps` are clicked first, in order; a step with `type` types into the element instead.
 */
import type { EndpointType } from '../api/types';
import type { Place } from './signalStore';

/** The tabs `shell/BackendView` mounted, in its order (the file is deleted). */
export const OLD_TABS = ['Dashboard', 'Endpoints', 'Data', 'Media', 'Users', 'Content', 'Logs', 'Inbox', 'Settings', 'Team'] as const;
export type OldTab = (typeof OLD_TABS)[number];
/** The file each old tab drew, most of them deleted. The parts it used are named by each feature's `source`. */
export const OLD_TAB_FILES: Readonly<Record<OldTab, string>> = {
  Dashboard: 'tabs/Dashboard.tsx',
  Endpoints: 'tabs/Endpoints.tsx',
  Data: 'tabs/Data.tsx',
  Media: 'tabs/Media.tsx',
  Users: 'tabs/Users.tsx',
  Content: 'tabs/Content.tsx',
  Logs: 'tabs/Logs.tsx',
  Inbox: 'tabs/Inbox.tsx',
  Settings: 'tabs/Settings.tsx',
  Team: 'tabs/Team.tsx',
};

/** The sections of the old Settings tab (`tabs/Settings.tsx`), by their old heading. */
export const OLD_SETTINGS_SECTIONS = [
  'Server',
  'Network',
  'Responses',
  'Faults, CORS and sessions',
  'Webhooks',
  'Push notifications',
  'OAuth sign-in mock',
  'Certificates',
  'Backup',
  'Check against an OpenAPI file',
  'TypeScript types',
  'Folder',
] as const;
export type OldSettingsSection = (typeof OLD_SETTINGS_SECTIONS)[number];

/** Where the window opens before the probe: the Workspace, a place of a running backend, a stopped or failed backend, or a team server. */
export type Where = 'home' | Place | 'stopped' | 'error' | 'team';

export type Probe = Readonly<
  | { role: string; name: string | RegExp; within?: Probe }
  | { setting: string; within?: Probe }
>;
export type Step = Probe & Readonly<{ type?: string }>;

export type Mounted = Readonly<{
  status: 'mounted';
  screens: readonly string[];
  /** The component that hosts it now, from `src/`. */
  component: string;
  where: Where;
  steps?: readonly Step[];
  probe: Probe;
  note?: string;
}>;

/** An old feature with no home yet. `task` is the open spec task that must give it one before it closes. */
export type Missing = Readonly<{ status: 'missing'; screens: readonly string[]; task: string; note: string }>;

export type OldFeature = Readonly<{
  id: string;
  tab: OldTab | 'BackendView';
  section?: OldSettingsSection;
  /** The old file, from `src/`; it may no longer exist. */
  source: string;
  feature: string;
  home: Mounted | Missing;
}>;

/** A screen of phase D's scope that waits for a later phase. Nothing old lived there, so nothing is mounted for it. */
export type Deferred = Readonly<{ screens: readonly string[]; what: string; phase: string; tasks: readonly string[] }>;

const settingsNav = { role: 'navigation', name: 'Settings sections' } as const;
const section = (name: string): Step => ({ role: 'button', name, within: settingsNav });
const region = (name: string) => ({ role: 'region', name }) as const;
const contentNav = { role: 'navigation', name: 'Content sections' } as const;
const dataNav = { role: 'navigation', name: 'Data sections' } as const;
const connect: readonly Step[] = [{ role: 'button', name: 'Connect' }];
const connectDialog = { role: 'dialog', name: 'Connect to shop' } as const;

export const OLD_FEATURES: readonly OldFeature[] = [
  {
    id: 'backend-view.header',
    tab: 'BackendView',
    source: 'shell/BackendView.tsx',
    feature: 'The backend name, its state and its folder above the tabs',
    home: { status: 'mounted', screens: ['A2'], component: 'yard/header/BackendMenu.tsx', where: 'mocks', probe: { role: 'button', name: 'Switch backend: shop' }, note: 'The header names the backend, and its name opens the list of all of them with their state and port (UX-1, T17.W2).' },
  },
  {
    id: 'backend-view.tabs',
    tab: 'BackendView',
    source: 'shell/BackendView.tsx',
    feature: 'The tab list that switched between the parts of a backend',
    home: { status: 'mounted', screens: ['A1'], component: 'yard/bar/Bar.tsx', where: 'mocks', probe: { role: 'button', name: 'Data', within: { role: 'navigation', name: 'Places' } }, note: 'Every place is in the bar or in More (T17.W2).' },
  },
  {
    id: 'dashboard.start-stop',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'Start and Stop',
    home: { status: 'mounted', screens: ['A1'], component: 'yard/Home.tsx', where: 'home', probe: { role: 'button', name: 'Stop', within: { role: 'listitem', name: 'shop' } } },
  },
  {
    id: 'dashboard.stopped',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'Start from inside a stopped backend',
    home: { status: 'mounted', screens: ['X3'], component: 'yard/Window.tsx', where: 'stopped', probe: { role: 'button', name: 'Start shop', within: { role: 'status', name: 'Backend status' } } },
  },
  {
    id: 'dashboard.error',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'What the engine said, and starting on another port',
    home: { status: 'mounted', screens: ['X3', 'S2'], component: 'yard/Window.tsx', where: 'error', steps: [{ role: 'button', name: 'Change port', within: { role: 'alert', name: 'Backend status' } }], probe: { role: 'navigation', name: 'Settings sections' } },
  },
  {
    id: 'dashboard.addresses',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'Addresses to use in the app, with Copy and the phone QR',
    home: { status: 'mounted', screens: ['C1', 'C4'], component: 'yard/ConnectSheet.tsx', where: 'mocks', steps: connect, probe: { role: 'list', name: 'Addresses', within: connectDialog } },
  },
  {
    id: 'dashboard.docs',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'Open the API docs (Swagger)',
    home: { status: 'mounted', screens: ['A5'], component: 'commands/CommandPalette.tsx', where: 'mocks', steps: [{ role: 'button', name: /^Quick open/ }, { role: 'combobox', name: 'Quick open', type: 'Documentation' }], probe: { role: 'option', name: 'Documentation' } },
  },
  {
    id: 'dashboard.stats',
    tab: 'Dashboard',
    source: 'tabs/Dashboard.tsx',
    feature: 'Requests per minute and errors',
    home: { status: 'mounted', screens: ['T1'], component: 'traffic/LastHourBars.tsx', where: 'traffic', probe: region('Last hour'), note: 'The spec (T17.D3) replaces the old numbers with the last-hour line; hits and the last status are on each route in Mocks.' },
  },
  {
    id: 'endpoints.list',
    tab: 'Endpoints',
    source: 'tabs/Endpoints.tsx',
    feature: 'The list of endpoints',
    home: { status: 'mounted', screens: ['E1'], component: 'mocks/RouteTree.tsx', where: 'mocks', probe: { role: 'tree', name: 'Routes' }, note: 'A tree of folders (T17.W3a). A row has the method, the path and the status of a response that is not Normal; its hits, last status and delay stand in Settings of the open route.' },
  },
  {
    id: 'endpoints.add',
    tab: 'Endpoints',
    source: 'tabs/EndpointDialog.tsx',
    feature: 'Add an endpoint',
    home: { status: 'mounted', screens: ['E6'], component: 'mocks/AddRoutes.tsx', where: 'mocks', steps: [{ role: 'button', name: 'New route', within: { role: 'complementary', name: 'Routes' } }], probe: { role: 'heading', name: 'Add routes' } },
  },
  {
    id: 'endpoints.edit',
    tab: 'Endpoints',
    source: 'tabs/EndpointDialog.tsx',
    feature: 'Change an endpoint',
    home: { status: 'mounted', screens: ['E2'], component: 'mocks/RouteForm.tsx', where: 'mocks', steps: [{ role: 'tab', name: 'Settings' }], probe: { role: 'form', name: 'Edit GET /products' }, note: 'Everything about the route itself, in groups, with an example of what the app gets. ROUTE_SETTINGS below says where each setting is (T17.W3c).' },
  },
  {
    id: 'endpoints.request',
    tab: 'Endpoints',
    source: 'tabs/EndpointDetail.tsx',
    feature: 'What an endpoint takes: path parameters, query and body',
    home: { status: 'mounted', screens: ['E2'], component: 'mocks/RequestTab.tsx', where: 'mocks', probe: { role: 'tab', name: 'Rules' }, note: 'What the route expects is in Rules, and what Send sends is in Params, Headers and Body (T17.W3b).' },
  },
  {
    id: 'endpoints.responses',
    tab: 'Endpoints',
    source: 'tabs/EndpointDetail.tsx',
    feature: 'Responses and scenarios, and the faults of one endpoint',
    home: { status: 'mounted', screens: ['E3'], component: 'mocks/MockResponse.tsx', where: 'mocks', probe: { role: 'tab', name: 'Mock response' }, note: 'The bar Active response chooses one, and Mock response edits it. The faults of the route are in Settings (T17.W3c).' },
  },
  {
    id: 'endpoints.try-it',
    tab: 'Endpoints',
    source: 'tabs/TryIt.tsx',
    feature: 'Try it',
    home: { status: 'mounted', screens: ['E4'], component: 'mocks/RouteDetail.tsx', where: 'mocks', probe: { role: 'button', name: 'Send' }, note: 'Send is beside the address on every view, and what came back is below the request (T17.W3b).' },
  },
  {
    id: 'endpoints.import',
    tab: 'Endpoints',
    source: 'tabs/ImportDialog.tsx',
    feature: 'Import an API file',
    home: { status: 'mounted', screens: ['E6'], component: 'mocks/AddRoutes.tsx', where: 'mocks', steps: [{ role: 'button', name: 'New route', within: { role: 'complementary', name: 'Routes' } }, { role: 'radio', name: 'Import a file' }], probe: { role: 'button', name: 'Choose a file…' } },
  },
  {
    id: 'endpoints.export',
    tab: 'Endpoints',
    source: 'tabs/ExportMenu.tsx',
    feature: 'Export as OpenAPI, Postman or a backend archive',
    home: { status: 'mounted', screens: ['E6'], component: 'mocks/RouteTree.tsx', where: 'mocks', probe: { role: 'button', name: 'More route actions' }, note: 'In the menu at the top of the tree, with Import a file (UX-7).' },
  },
  {
    id: 'endpoints.graphql',
    tab: 'Endpoints',
    source: 'tabs/GraphqlRunner.tsx',
    feature: 'Query a GraphQL endpoint',
    home: { status: 'mounted', screens: ['E7'], component: 'mocks/RouteDetail.tsx', where: 'mocks', steps: [{ role: 'treeitem', name: /^POST \/graphql/ }], probe: { role: 'form', name: 'GraphQL operation' } },
  },
  {
    id: 'endpoints.live',
    tab: 'Endpoints',
    source: 'tabs/LivePanel.tsx',
    feature: 'WebSocket and SSE clients and messages',
    home: { status: 'mounted', screens: ['E7'], component: 'mocks/RouteDetail.tsx', where: 'mocks', steps: [{ role: 'treeitem', name: /^GET \/live\/orders/ }], probe: { role: 'form', name: 'Send a message' } },
  },
  {
    id: 'data.tables',
    tab: 'Data',
    source: 'tabs/Data.tsx',
    feature: 'The rows of a collection, with search',
    home: { status: 'mounted', screens: ['D2'], component: 'content/TablesScreen.tsx', where: 'data', probe: { role: 'grid', name: 'Records of products' } },
  },
  {
    id: 'data.import-export',
    tab: 'Data',
    source: 'tabs/Data.tsx',
    feature: 'Import and export a collection',
    home: { status: 'mounted', screens: ['D2'], component: 'content/TablesScreen.tsx', where: 'data', probe: { role: 'button', name: 'Import', within: region('products') } },
  },
  {
    id: 'data.record',
    tab: 'Data',
    source: 'tabs/RowDialog.tsx',
    feature: 'Add and change a record',
    home: { status: 'mounted', screens: ['D3'], component: 'content/RecordEditor.tsx', where: 'data', steps: [{ role: 'button', name: 'New record' }], probe: { role: 'heading', name: 'New record' } },
  },
  {
    id: 'data.fields',
    tab: 'Data',
    source: 'tabs/FieldsDialog.tsx',
    feature: 'The fields of a collection',
    home: { status: 'mounted', screens: ['D4'], component: 'content/FieldsSheet.tsx', where: 'data', steps: [{ role: 'tab', name: /^Fields/ }], probe: { role: 'table', name: 'Fields of products' } },
  },
  {
    id: 'media',
    tab: 'Media',
    source: 'tabs/Media.tsx',
    feature: 'Uploaded files',
    home: { status: 'mounted', screens: ['D6'], component: 'content/MediaScreen.tsx', where: 'content', steps: [{ role: 'button', name: 'Media', within: contentNav }], probe: { role: 'heading', name: 'Media' } },
  },
  {
    id: 'users',
    tab: 'Users',
    source: 'tabs/Users.tsx',
    feature: 'App users, their tokens and who is signed in',
    home: { status: 'mounted', screens: ['D5'], component: 'content/UsersScreen.tsx', where: 'data', steps: [{ role: 'button', name: 'Users and tokens', within: dataNav }], probe: { role: 'heading', name: 'Signed in now' } },
  },
  {
    id: 'content.entries',
    tab: 'Content',
    source: 'tabs/Content.tsx',
    feature: 'Content entries, with draft and publish',
    home: { status: 'mounted', screens: ['D1'], component: 'content/ContentEntries.tsx', where: 'content', steps: [{ role: 'button', name: 'Entries', within: contentNav }], probe: { role: 'button', name: 'New entry' } },
  },
  {
    id: 'content.entry-editor',
    tab: 'Content',
    source: 'tabs/EntryEditor.tsx',
    feature: 'Write one entry in each locale',
    home: { status: 'mounted', screens: ['D1'], component: 'content/EntryPanel.tsx', where: 'content', steps: [{ role: 'button', name: 'Entries', within: contentNav }, { role: 'button', name: 'New entry' }], probe: { role: 'button', name: 'Close the new entry' } },
  },
  {
    id: 'content.types',
    tab: 'Content',
    source: 'tabs/ContentTypeDialog.tsx',
    feature: 'Content types and their fields',
    home: { status: 'mounted', screens: ['D7'], component: 'content/ContentTypes.tsx', where: 'content', steps: [{ role: 'button', name: 'Content types', within: contentNav }], probe: { role: 'button', name: 'New content type' } },
  },
  {
    id: 'content.languages',
    tab: 'Content',
    source: 'tabs/ContentTypeDialog.tsx',
    feature: 'The languages content is written in, and the default',
    home: { status: 'mounted', screens: ['D7'], component: 'content/Languages.tsx', where: 'content', steps: [{ role: 'button', name: 'Languages', within: contentNav }], probe: { role: 'button', name: 'Add language' } },
  },
  {
    id: 'logs.list',
    tab: 'Logs',
    source: 'tabs/Logs.tsx',
    feature: 'The request log',
    home: { status: 'mounted', screens: ['T1'], component: 'traffic/LiveRequests.tsx', where: 'traffic', probe: { role: 'table', name: 'Requests' } },
  },
  {
    id: 'logs.detail',
    tab: 'Logs',
    source: 'tabs/Logs.tsx',
    feature: 'One request with its headers, body and response',
    home: { status: 'mounted', screens: ['T2'], component: 'traffic/RequestDetail.tsx', where: 'traffic', steps: [{ role: 'button', name: /^GET \/api\/products/ }], probe: region('Request detail') },
  },
  {
    id: 'logs.spec',
    tab: 'Logs',
    source: 'tabs/Logs.tsx',
    feature: 'Requests that break the API spec',
    home: { status: 'mounted', screens: ['T2'], component: 'traffic/RequestDetail.tsx', where: 'traffic', steps: [{ role: 'button', name: /^GET \/api\/products/ }], probe: { role: 'group', name: 'Did not match the rules' } },
  },
  {
    id: 'logs.engine',
    tab: 'Logs',
    source: 'tabs/Logs.tsx',
    feature: 'The engine log',
    home: { status: 'mounted', screens: ['T3'], component: 'traffic/ServerLog.tsx', where: 'traffic', steps: [{ role: 'tab', name: 'Server log' }], probe: { role: 'heading', name: 'Server log' } },
  },
  {
    id: 'inbox.list',
    tab: 'Inbox',
    source: 'tabs/Inbox.tsx',
    feature: 'The requests an inbox endpoint captured',
    home: { status: 'mounted', screens: ['T1'], component: 'traffic/LiveRequests.tsx', where: 'traffic', steps: [{ role: 'searchbox', name: /^Filter/, type: 'captured' }], probe: { role: 'button', name: 'POST /api/inbox/stripe' } },
  },
  {
    id: 'inbox.address',
    tab: 'Inbox',
    source: 'tabs/Inbox.tsx',
    feature: 'Where the inbox is, to give to a third party',
    home: { status: 'mounted', screens: ['S5'], component: 'settings/WebhookRows.tsx', where: 'settings', steps: [section('Push and webhooks')], probe: { setting: 'Capture inbox' } },
  },
  {
    id: 'inbox.body',
    tab: 'Inbox',
    source: 'tabs/Inbox.tsx',
    feature: 'The whole captured request: query, headers and body',
    home: { status: 'mounted', screens: ['E7'], component: 'mocks/CaptureView.tsx', where: 'mocks', steps: [{ role: 'treeitem', name: /^POST \/inbox\/stripe/ }, { role: 'button', name: /^Open POST \/api\/inbox\/stripe/ }], probe: { role: 'table', name: 'Captured headers' } },
  },
  {
    id: 'inbox.replay',
    tab: 'Inbox',
    source: 'tabs/Inbox.tsx',
    feature: 'Send a captured request on to another address',
    home: { status: 'mounted', screens: ['E7'], component: 'mocks/CaptureView.tsx', where: 'mocks', steps: [{ role: 'treeitem', name: /^POST \/inbox\/stripe/ }, { role: 'button', name: /^Open POST \/api\/inbox\/stripe/ }], probe: { role: 'form', name: 'Replay' } },
  },
  {
    id: 'inbox.clear',
    tab: 'Inbox',
    source: 'tabs/Inbox.tsx',
    feature: 'Clear the inbox',
    home: { status: 'mounted', screens: ['E7'], component: 'mocks/CaptureView.tsx', where: 'mocks', steps: [{ role: 'treeitem', name: /^POST \/inbox\/stripe/ }], probe: { role: 'button', name: 'Clear' } },
  },
  {
    id: 'settings.server',
    tab: 'Settings',
    section: 'Server',
    source: 'tabs/SettingsServer.tsx',
    feature: 'Port and HTTPS',
    home: { status: 'mounted', screens: ['S2'], component: 'settings/ServerSection.tsx', where: 'settings', probe: { setting: 'HTTPS', within: region('Server and HTTPS') } },
  },
  {
    id: 'settings.public-access',
    tab: 'Settings',
    section: 'Server',
    source: 'tabs/SettingsServer.tsx',
    feature: 'Public API access with a key, on a team server',
    home: { status: 'mounted', screens: ['S2'], component: 'settings/ServerSection.tsx', where: 'team', probe: { setting: 'Public API access', within: region('Server and HTTPS') } },
  },
  {
    id: 'settings.network',
    tab: 'Settings',
    section: 'Network',
    source: 'tabs/SettingsNetwork.tsx',
    feature: 'Network presets, delay and test mode',
    home: { status: 'mounted', screens: ['S3'], component: 'simulate/SimulateScreen.tsx', where: 'simulate', probe: { setting: 'Test mode', within: region('Test mode') } },
  },
  {
    id: 'settings.responses',
    tab: 'Settings',
    section: 'Responses',
    source: 'tabs/SettingsResponses.tsx',
    feature: 'Success wrapper, error format, common headers and templates',
    home: { status: 'mounted', screens: ['S1'], component: 'settings/ResponsesSection.tsx', where: 'settings', steps: [section('Responses')], probe: { setting: 'Response templates', within: region('Responses') } },
  },
  {
    id: 'settings.faults',
    tab: 'Settings',
    section: 'Faults, CORS and sessions',
    source: 'tabs/SettingsFaults.tsx',
    feature: 'Failures, rate limit and session mode',
    home: { status: 'mounted', screens: ['S3', 'S4'], component: 'settings/OtherSections.tsx', where: 'settings', steps: [section('Sign-in and OAuth')], probe: { setting: 'Session mode', within: region('Sign-in and OAuth') } },
  },
  {
    id: 'settings.cors',
    tab: 'Settings',
    section: 'Faults, CORS and sessions',
    source: 'tabs/SettingsFaults.tsx',
    feature: 'CORS',
    home: { status: 'mounted', screens: ['S2'], component: 'settings/ServerSection.tsx', where: 'settings', probe: { setting: 'CORS', within: region('Server and HTTPS') } },
  },
  {
    id: 'settings.webhooks',
    tab: 'Settings',
    section: 'Webhooks',
    source: 'tabs/SettingsWebhooks.tsx',
    feature: 'Webhook targets and their deliveries',
    home: { status: 'mounted', screens: ['S5'], component: 'settings/WebhookRows.tsx', where: 'settings', steps: [section('Push and webhooks')], probe: { setting: 'Webhook targets', within: region('Push and webhooks') } },
  },
  {
    id: 'settings.push',
    tab: 'Settings',
    section: 'Push notifications',
    source: 'tabs/SettingsPush.tsx',
    feature: 'APNs and FCM keys, a test push and its history',
    home: { status: 'mounted', screens: ['S5'], component: 'settings/PushRows.tsx', where: 'settings', steps: [section('Push and webhooks')], probe: { setting: 'APNs', within: region('Push and webhooks') } },
  },
  {
    id: 'settings.oauth',
    tab: 'Settings',
    section: 'OAuth sign-in mock',
    source: 'tabs/SettingsOauth.tsx',
    feature: 'The OAuth sign-in mock and the addresses to paste',
    home: { status: 'mounted', screens: ['S4'], component: 'settings/SignInSection.tsx', where: 'settings', steps: [section('Sign-in and OAuth')], probe: { setting: 'OAuth mock', within: region('Sign-in and OAuth') } },
  },
  {
    id: 'settings.certificates',
    tab: 'Settings',
    section: 'Certificates',
    source: 'tabs/SettingsCertificates.tsx',
    feature: 'The HTTPS certificate',
    home: { status: 'mounted', screens: ['S2'], component: 'settings/Certificate.tsx', where: 'settings', probe: { setting: 'Certificate', within: region('Server and HTTPS') } },
  },
  {
    id: 'settings.certificates-devices',
    tab: 'Settings',
    section: 'Certificates',
    source: 'tabs/SettingsCertificates.tsx',
    feature: 'Trusting the certificate on a simulator or a phone',
    home: { status: 'mounted', screens: ['C2', 'C3'], component: 'yard/DevicesPanel.tsx', where: 'mocks', steps: [...connect, { role: 'tab', name: 'Devices', within: connectDialog }], probe: { role: 'heading', name: 'Phone or tablet on Wi-Fi' } },
  },
  {
    id: 'settings.backup',
    tab: 'Settings',
    section: 'Backup',
    source: 'tabs/SettingsTools.tsx',
    feature: 'Export and restore a backup',
    home: { status: 'mounted', screens: ['S8'], component: 'settings/BackupSection.tsx', where: 'settings', steps: [section('Backup')], probe: { setting: 'Restore', within: region('Backup') } },
  },
  {
    id: 'settings.openapi-check',
    tab: 'Settings',
    section: 'Check against an OpenAPI file',
    source: 'tabs/SettingsTools.tsx',
    feature: 'Compare the backend with an OpenAPI file',
    home: { status: 'mounted', screens: ['S8'], component: 'settings/BackupSection.tsx', where: 'settings', steps: [section('Backup')], probe: { setting: 'Check against OpenAPI', within: region('Backup') } },
  },
  {
    id: 'settings.types',
    tab: 'Settings',
    section: 'TypeScript types',
    source: 'tabs/SettingsTools.tsx',
    feature: 'Save TypeScript types',
    home: { status: 'mounted', screens: ['S8'], component: 'settings/BackupSection.tsx', where: 'settings', steps: [section('Backup')], probe: { setting: 'TypeScript types', within: region('Backup') } },
  },
  {
    id: 'settings.folder',
    tab: 'Settings',
    section: 'Folder',
    source: 'tabs/SettingsTools.tsx',
    feature: 'Show the backend folder',
    home: { status: 'mounted', screens: ['S8'], component: 'settings/BackupSection.tsx', where: 'settings', steps: [section('Backup')], probe: { setting: 'Folder', within: region('Backup') } },
  },
  {
    id: 'team',
    tab: 'Team',
    source: 'tabs/Team.tsx',
    feature: 'Members, roles, API keys and the audit log on a team server',
    home: { status: 'mounted', screens: ['S7'], component: 'settings/TeamSection.tsx', where: 'team', steps: [section('Team')], probe: region('Team') },
  },
];

/** Phase D screens that wait for a later phase, named in the spec's phase D rule and its D2 to D4 tasks. */
export const DEFERRED: readonly Deferred[] = [
  { screens: ['D8'], what: 'Snapshots: named snapshots, restore and reset to seed', phase: 'H', tasks: ['T17.H1'] },
  { screens: ['T5'], what: 'Upstream: the proxy target and what happens to unknown paths', phase: 'H', tasks: ['T17.H2'] },
  { screens: ['T6'], what: 'Interception: mock or passthrough per endpoint, and Record', phase: 'H', tasks: ['T17.H2'] },
  { screens: ['S6', 'E5'], what: 'Expect requests, in Automated tests and in Checks', phase: 'H', tasks: ['T17.H3'] },
  { screens: ['G3'], what: 'Agent activity in Traffic, with undo of a batch', phase: 'G', tasks: ['T17.G4'] },
  { screens: ['I1', 'I2', 'I3'], what: 'Share links', phase: 'I', tasks: ['T17.I3'] },
];

/** Where a setting of a route is changed: Settings, Mock response, Rules, or the bar Active response above them. */
export type RouteView = 'settings' | 'mock' | 'rules' | 'active';
/** `label` is what stands beside the field in Settings. `none` says why a person cannot change it. */
export type RouteSetting = Readonly<{ view: 'settings'; label: string } | { view: Exclude<RouteView, 'settings'> } | { none: string }>;
const field = (label: string): RouteSetting => ({ view: 'settings', label });
const connections = { maxConnections: field('Most connections'), maxConnectionsPerIp: field('Most connections from one address') } as const;
const sockets = { ...connections, pingIntervalMs: field('Ping every (ms)'), maxBufferedBytes: field('Most waiting data (bytes)') } as const;

/**
 * Every setting that a route can have in `backend.json`, by its kind, and where the app has it (T17.W3c, T17.N7).
 * `routeSettings.test.tsx` compares the names with the engine's schema and finds each field, so a new setting of the
 * engine without a place in the app fails the test.
 */
export const ROUTE_SETTINGS: Readonly<Record<'all' | EndpointType, Readonly<Record<string, RouteSetting>>>> = {
  all: {
    id: { none: 'The engine finds the route by it. It is made from the method and the path of a new route.' },
    importedFrom: { none: 'An import writes it, to know its routes again.' },
    type: field('What should it do?'),
    method: field('Method'),
    path: field('Path'),
    aliases: field('More paths'),
    summary: field('Note'),
    tags: field('Folder'),
    auth: field('Needs sign-in'),
    wrap: field('Success wrapper'),
    headers: field('Headers'),
    latency: field('Speed'),
    network: field('Speed'),
    faults: field('Faults'),
    scenarios: { view: 'mock' },
    rotation: { view: 'active' },
  },
  crud: {
    collection: field('Table'),
    action: field('What it does'),
    field: field('Field'),
    countName: field('Name of the number'),
    listShape: field('Shape of the list'),
    defaultLimit: field('Rows in a page'),
    searchFields: field('Search looks in'),
    ownerField: field('Whose rows'),
    single: field('One row for each person'),
    where: field('Only rows where'),
    set: field('Always write'),
    partial: field('Change only the fields that the request sends'),
    reply: field('What it sends back'),
    hiddenFields: field('Leave these fields out of the response'),
    media: field('A file shows as'),
    unknownFields: field('A field that the table does not have'),
    deleteMarkers: field('Add isDeleted and deletedOn to the response'),
    successStatus: field('Status of a success'),
  },
  static: {
    status: { view: 'mock' },
    body: { view: 'mock' },
    file: { none: 'No screen changes it yet: that comes with T17.X2. Until then it is written in backend.json.' },
    headers: { view: 'mock' },
    request: { view: 'rules' },
  },
  inbox: { status: { view: 'mock' }, body: { view: 'mock' }, headers: { view: 'mock' }, keep: field('Requests to keep') },
  auth: { action: field('What it does') },
  users: { action: field('What it does') },
  upload: { maxBytes: field('Largest file (MB)'), multiple: field('Accept several files at once') },
  download: {},
  handler: { file: field('File name'), timeoutMs: field('Time limit (ms)') },
  graphql: {
    schema: field('Schema'),
    resolvers: field('GraphQL resolvers'),
    requireAuth: field('Operations that need a sign-in'),
    introspection: field('Tell tools about the schema (introspection)'),
    maxDepth: field('Deepest query'),
    maxFields: field('Most fields'),
    maxQueryBytes: field('Longest query (bytes)'),
    maxOperationsPerConnection: field('Most subscriptions of one connection'),
    initTimeoutMs: field('Time to start a subscription (ms)'),
    ...sockets,
  },
  websocket: {
    behavior: field('What it does with a message'),
    rules: field('WebSocket rules'),
    onConnect: field('Welcome message'),
    on: field('Send these data changes'),
    subprotocols: field('Subprotocols'),
    maxPayloadBytes: field('Largest message (KB)'),
    ...sockets,
  },
  sse: {
    script: field('SSE script'),
    on: field('Send these data changes'),
    retryMs: field('Connect again after (ms)'),
    heartbeatMs: field('Heartbeat (ms)'),
    idleTimeoutMs: field('Close a quiet connection after (ms)'),
    bufferSize: field('Messages to keep'),
    ...connections,
  },
};
