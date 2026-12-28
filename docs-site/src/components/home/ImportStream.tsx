'use client';

import { useRef } from 'react';

import { useSeen } from './use-motion';

const formats = ['OpenAPI', 'Postman', 'Insomnia', 'Bruno', 'Mockoon', 'HAR', 'cURL'];
const routes = [
  { method: 'POST', path: '/auth/login', colour: 'text-[#4840c5] dark:text-[#b2adff]' },
  { method: 'GET', path: '/products', colour: 'text-[#0b7a55] dark:text-[#62dfb5]' },
  { method: 'GET', path: '/products/:id', colour: 'text-[#0b7a55] dark:text-[#62dfb5]' },
  { method: 'PATCH', path: '/products/:id', colour: 'text-[#9a5200] dark:text-[#ffc07b]' },
  { method: 'GET', path: '/orders', colour: 'text-[#0b7a55] dark:text-[#62dfb5]' },
];

/** The files that you have fall into one backend, and its routes appear. The text beside it says the same. */
export function ImportStream() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  return (
    <div ref={box} aria-hidden className={`stream ${seen ? 'falling' : ''}`}>
      <ul className="flex flex-wrap justify-center gap-2">
        {formats.map((format, index) => (
          <li key={format} style={{ '--turn': index } as React.CSSProperties} className="relative rounded-lg border bg-fd-background px-3.5 py-1.5 text-[15px] font-medium">
            {format}
            <span className="stream-drop" />
          </li>
        ))}
      </ul>
      <div className="mt-24 overflow-hidden rounded-2xl border bg-fd-background shadow-[0_24px_48px_-28px_rgb(11_12_63/0.45)]">
        <p className="border-b px-5 py-3 font-mono text-sm">backend.json</p>
        <ul className="p-3 font-mono text-sm">
          {routes.map(({ method, path, colour }, index) => (
            <li key={method + path} style={{ '--turn': index } as React.CSSProperties} className="stream-route flex gap-4 rounded-lg px-3 py-2">
              <span className={`w-14 font-semibold ${colour}`}>{method}</span>
              {path}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
