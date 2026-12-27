import type { TourStep } from './tours';

const HELP: TourStep = { target: '[data-tour="help"]', title: 'Help', text: 'How to do the common things, the keys, the whole guide and the tours. Take this tour again from there.' };

export const TOUR_STEPS: Readonly<Record<string, readonly TourStep[]>> = {
  mocks: [
    { target: '[role="tree"][aria-label="Routes"]', title: 'Routes', text: 'Every route, in folders. A click or Enter opens one; Shift+F10 sends, copies or deletes it.' },
    { target: '.md-address', title: 'Address and Send', text: 'The full address of the route, with the values from Params. Send, or ⌘↵ (Ctrl+Enter on Windows and Linux), calls it.' },
    { target: '.mocks-active', title: 'Active response', text: 'What your app gets from this route. Pick Server error and the next request fails. Normal or Undo puts it back.' },
    { target: '[role="tablist"][aria-label="Route views"]', title: 'Route views', text: 'Params, Headers and Body are only for this call. Mock response, Rules, Checks and Settings change the route.' },
    HELP,
  ],
  runner: [
    { target: '#runner-list, .runner-list-button', title: 'Saved requests', text: 'Saved requests in their folders, one file each in your project, so they go into git with it. Environments are at the top.' },
    { target: '.runner .md-address', title: 'Address and Send', text: 'Type a URL or paste a cURL command. Send, or ⌘↵ (Ctrl+Enter on Windows and Linux), calls it.' },
    { target: '[role="tablist"][aria-label="Request parts"]', title: 'Request parts', text: 'Params, sign-in, headers, body, tests and settings for this request.' },
    { target: '.runner .md-response', title: 'Response', text: 'Status, time and body. Save as response keeps it on a route, which then sends it.' },
    HELP,
  ],
  traffic: [
    { target: '[role="table"][aria-label="Requests"], .calls-empty', title: 'Traffic', text: 'Every call that reached this backend, newest first, with its status, where it came from and the response it got.' },
    { target: '[aria-label="Requests"] .call-row', title: 'One call', text: 'Select a row to see the request and the response side by side. From there, open its route, send it again or save the response.' },
    HELP,
  ],
  devices: [
    { target: 'section[aria-labelledby="signal-devices"]', title: 'Devices', text: 'Simulators, emulators and USB devices on this computer, each with whether it trusts HTTPS.' },
    { target: 'ul[aria-label="Devices"] li', title: 'HTTPS trust', text: 'Not installed means HTTPS calls from that device fail. Connect shows the fix for each one.' },
    { target: '.ws-next', title: 'Next step', text: 'Start the backend, send a sample request, then connect your app: the addresses, the code and the QR for a phone on the same Wi-Fi.' },
  ],
  agents: [
    { target: '[aria-label="Connect an agent"]', title: 'Connect an agent', text: 'Copy the setup for Claude, Codex or Cursor. The agent then reads and changes this backend over MCP.' },
    { target: '[aria-label="Agent access"]', title: 'Access', text: 'Choose what agents may do, from read only to full edits, and turn single tools off.' },
    { target: '[aria-label="Agent activity"]', title: 'Activity', text: 'Every batch of changes an agent made, each one click to undo.' },
  ],
};
