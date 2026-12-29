'use client';

import { ImageZoom, Lightbox } from 'fumadocs-ui/components/image-zoom';
import type { StaticImageData } from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

import errorDark from '@/assets/home/error-dark.webp';
import errorLight from '@/assets/home/error-light.webp';
import agentsDark from '@/assets/home/agents-dark.webp';
import agentsLight from '@/assets/home/agents-light.webp';
import dataDark from '@/assets/home/data-dark.webp';
import dataLight from '@/assets/home/data-light.webp';
import fileDark from '@/assets/home/file-dark.webp';
import fileLight from '@/assets/home/file-light.webp';
import networkDark from '@/assets/home/network-dark.webp';
import networkLight from '@/assets/home/network-light.webp';
import trafficDark from '@/assets/home/traffic-dark.webp';
import trafficLight from '@/assets/home/traffic-light.webp';

type ScreenProps = Readonly<{ light: StaticImageData; dark: StaticImageData; alt: string }>;

/** The app across the page, in the look of the page. A click or Enter fills the screen with it. On a phone it keeps a size
 *  that can be read, and moves sideways under the finger. */
function Screen({ light, dark, alt }: ScreenProps) {
  return (
    <Lightbox>
      {(
        [
          ['light', light],
          ['dark', dark],
        ] as const
      ).map(([tone, picture]) => (
        <div
          key={tone}
          className={`max-sm:overflow-x-auto max-sm:rounded-lg ${tone === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
        >
          <ImageZoom
            src={picture}
            alt={alt}
            sizes="(min-width: 1472px) 1424px, (min-width: 640px) 100vw, 736px"
            loading="lazy"
            className="h-auto w-[46rem] max-w-none rounded-lg border border-fd-foreground/15 shadow-(--shadow-sheet) sm:w-full sm:rounded-2xl"
          />
        </div>
      ))}
    </Lightbox>
  );
}

const places = [
  {
    id: 'traffic',
    name: 'Traffic',
    title: 'See each call your app makes',
    text: 'A call shows up as it arrives, with the request, the response and why it was chosen. Send it again, or save its answer to the route.',
    href: '/docs/guide/traffic',
    link: 'Inspect calls',
    light: trafficLight,
    dark: trafficDark,
    alt: 'Traffic: a call to /api/v1/products with status 500, and the reason that it got this answer',
  },
  {
    id: 'simulate',
    name: 'Simulate',
    title: 'Test a slow or broken network',
    text: 'Make every answer slow, let some calls fail, or go offline. It works at once, without a change in your app.',
    href: '/docs/guide/recipe-offline-slow',
    link: 'Try your app offline',
    light: networkLight,
    dark: networkDark,
    alt: 'Simulate: the network is set to Slow 3G',
  },
  {
    id: 'files',
    name: 'Files',
    title: 'Answer with an image or a document',
    text: 'The file is made for you: an image, a PDF, a Word document or a table, with the size and the words you choose.',
    href: '/docs/guide/response-files',
    link: 'Send a file',
    light: fileLight,
    dark: fileDark,
    alt: 'A route that answers with an image of 640 by 480 pixels with the words Essence Mascara, and the answer below it',
  },
  {
    id: 'data',
    name: 'Data',
    title: 'Keep real records',
    text: 'What your app adds, changes or deletes is there on its next call. Edit the tables by hand, or import them.',
    href: '/docs/guide/data',
    link: 'Work with data',
    light: dataLight,
    dark: dataDark,
    alt: 'Data: the products table with its records',
  },
  {
    id: 'agents',
    name: 'Agents',
    title: 'Let an AI agent help',
    text: 'An agent reads your backend and, if you allow it, changes it. A snapshot comes first, so you can undo it.',
    href: '/docs/guide/recipe-ai-agents',
    link: 'Connect an agent',
    light: agentsLight,
    dark: agentsDark,
    alt: 'Agents: you choose if agents may only read, make changes, or do everything',
  },
  {
    id: 'routes',
    name: 'Routes',
    title: 'Choose what a route sends',
    text: 'Switch a route to an error, and your app gets it on its next call.',
    href: '/docs/guide/endpoints',
    link: 'Change an answer',
    light: errorLight,
    dark: errorDark,
    alt: 'The app: the routes of a shop, one of them set to Server error, and the error that it sends',
  },
] as const;

/** Places of the app on one stage. */
export function Tour() {
  const [at, setAt] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: places.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = (to + places.length) % places.length;
    setAt(next);
    tabs.current[next]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Places of the app" onKeyDown={onKeyDown} className="places">
        {places.map(({ id, name }, index) => (
          <button
            key={id}
            ref={(element) => {
              tabs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={index === at}
            aria-controls={`place-${id}`}
            tabIndex={index === at ? 0 : -1}
            onClick={() => {
              setAt(index);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {places.map(({ id, title, text, href, link, light, dark, alt }, index) => (
        <div key={id} role="tabpanel" id={`place-${id}`} aria-labelledby={`tab-${id}`} hidden={index !== at} className="place">
          <div className="mx-auto max-w-2xl px-1 py-8 text-center sm:py-10">
            <h3 className="text-2xl font-semibold tracking-tight text-balance">{title}</h3>
            <p className="mt-2">
              {text}{' '}
              <Link href={href} className="site-link">
                {link}
              </Link>
            </p>
          </div>
          <Screen light={light} dark={dark} alt={alt} />
        </div>
      ))}
    </div>
  );
}
