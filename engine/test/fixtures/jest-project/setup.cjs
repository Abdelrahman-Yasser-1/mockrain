const axios = require('axios');
const { setupMockrainBackend } = require('mockrain/test');

// One line of setup. `MOCKRAIN_BACKEND` is a backend folder or https://<server>/b/<name>; `MOCKRAIN_BACKEND_KEY` is a read-definition key.
globalThis.mockrainBackend = setupMockrainBackend({
  source: process.env.MOCKRAIN_BACKEND,
  apiKey: process.env.MOCKRAIN_BACKEND_KEY,
  cacheDir: process.env.MOCKRAIN_CACHE_DIR,
  isolate: process.env.MOCKRAIN_ISOLATE === 'test' ? 'test' : 'file',
});

// The app's HTTP client: its base URL is read lazily, after the kit's beforeAll has started the backend.
globalThis.api = axios.create({ validateStatus: () => true });
beforeAll(() => {
  globalThis.api.defaults.baseURL = globalThis.mockrainBackend.url;
});
