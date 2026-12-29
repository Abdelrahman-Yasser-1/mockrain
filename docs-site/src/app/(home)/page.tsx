import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import { Download } from 'lucide-react';
import Link from 'next/link';

import { LiveDemo } from '@/components/home/LiveDemo';
import { Tour } from '@/components/home/Tour';
import { firstAnswer, firstSteps } from '@/lib/first-steps';
import { Downloads } from '@/components/home/Downloads';

const themes = { light: 'github-light', dark: 'github-dark' };
const wide = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const heading = 'section-title';
const link = 'site-link';

const testExample = `import { setupMockrainBackend } from 'mockrain/test';

const backend = setupMockrainBackend({ source: './shop' });

test('lists products', async () => {
  const response = await fetch(\`\${backend.url}/products\`);
  expect(response.status).toBe(200);
});`;

/** What it is, a try of it, what it does, and how to get it (T17.W8). */
export default function HomePage() {
  return (
    <div className="landing">
      <section className="hero">
        <h1>Choose what your backend answers</h1>
        <p>Mockrain runs a fake backend on your computer, for any app or framework.</p>
        <div className="actions">
          <a href="#download">
            <Download aria-hidden size={18} />
            Download the beta
          </a>
          <Link href="/docs">Read the docs</Link>
        </div>
        <LiveDemo />
        <p className="caption">
          Choose an answer and see what an app does with it. These are the real answers of Mockrain, and the slow one is slow.
        </p>
      </section>

      <section className={`${wide} py-20`}>
        <h2 className={`${heading} mb-8 text-center`}>Everything your app needs from a backend</h2>
        <Tour />
      </section>

      <section className="test-kit dark">
        <div className={`${wide} py-20 sm:py-24`}>
          <div className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
            <div>
              <h2 className={heading}>Use the same backend in your tests</h2>
              <p className="mt-4">
                The test kit starts it inside Jest or Vitest, on a free port and with a clean copy of the data. Nothing is shared
                between two runs.
              </p>
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                <Link href="/docs/package/test-kit" className={link}>
                  Set up the test kit
                </Link>
                <Link href="/docs/guide/recipe-collection-ci" className={link}>
                  Run requests in CI
                </Link>
              </p>
            </div>
            <div className="min-w-0">
              <ServerCodeBlock
                code={testExample}
                lang="ts"
                themes={themes}
                codeblock={{ title: 'products.test.ts', className: 'my-0' }}
              />
            </div>
          </div>
        </div>
      </section>

      <section className={`${wide} grid items-center gap-x-16 gap-y-12 py-20 sm:py-28 lg:grid-cols-2`}>
        <div>
          <h2 className={heading}>Bring the API you have</h2>
          <p className="mt-4">
            Import OpenAPI, Postman, Insomnia, Bruno, Mockoon, a HAR file or cURL commands. You see what changes before anything
            is written.
          </p>
          <p className="mt-4">
            <Link href="/docs/guide/import-collections" className={link}>
              Import a collection
            </Link>
          </p>
          <h2 className="mt-12 text-2xl font-semibold tracking-tight">Connect the app you build</h2>
          <p className="mt-3">Copy the address and the code, for a simulator, an emulator or a phone.</p>
          <ul className="mt-4 grid max-w-md grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            <li>
              <Link href="/docs/guide/quickstart-react-native" className={link}>
                React Native
              </Link>
            </li>
            <li>
              <Link href="/docs/guide/quickstart-flutter" className={link}>
                Flutter
              </Link>
            </li>
            <li>
              <Link href="/docs/guide/quickstart-swift" className={link}>
                Swift
              </Link>
            </li>
            <li>
              <Link href="/docs/guide/quickstart-kotlin" className={link}>
                Kotlin
              </Link>
            </li>
            <li>
              <Link href="/docs/guide/quickstart-web-vite" className={link}>
                Vite
              </Link>
            </li>
            <li>
              <Link href="/docs/guide/quickstart-web-next" className={link}>
                Next.js
              </Link>
            </li>
          </ul>
        </div>
        <ul className="formats" aria-label="Supported imports">
          {['OpenAPI', 'Postman', 'Insomnia', 'Bruno', 'Mockoon', 'HAR', 'cURL'].map((format) => (
            <li key={format}>{format}</li>
          ))}
        </ul>
      </section>

      <div id="download" className="scroll-mt-14">
        <Downloads />
      </div>

      <section id="start" className={`${wide} grid scroll-mt-14 gap-x-16 gap-y-8 py-20 sm:py-24 lg:grid-cols-[2fr_3fr]`}>
        <div>
          <h2 className={heading}>Start a backend and ask it something</h2>
          <p className="mt-4">
            You need Node 24.3 or newer. There is nothing to install: <code className="text-[0.88em]">npx</code> gets the package
            from npm.
          </p>
        </div>
        <div className="min-w-0">
          <ol className="list-decimal space-y-5 pl-6 marker:text-fd-muted-foreground">
            {firstSteps.map(({ title, command }) => (
              <li key={command} className="pl-1">
                {title}
                <ServerCodeBlock code={command} lang="bash" themes={themes} codeblock={{ className: 'wrap-lines my-2' }} />
              </li>
            ))}
          </ol>
          <h3 className="mt-8 font-semibold">The answer to expect</h3>
          <ServerCodeBlock
            code={firstAnswer}
            lang="json"
            themes={themes}
            codeblock={{ className: 'wrap-lines my-2 border-fd-primary/50' }}
          />
          <p className="mt-6">
            You have a backend. Next,{' '}
            <Link href="/docs/guide/connect" className={link}>
              connect your app
            </Link>{' '}
            to it, or{' '}
            <Link href="/docs/guide/endpoints" className={link}>
              change what a route sends
            </Link>
            .
          </p>
        </div>
      </section>
      <section className="questions">
        <h2 className={heading}>Questions</h2>
        <details>
          <summary>Is it free?</summary>
          <p>Yes. Mockrain is free and open source under the MIT licence.</p>
        </details>
        <details>
          <summary>Does my data leave my computer?</summary>
          <p>The backend runs locally. If you forward requests to another server, that server receives them.</p>
        </details>
        <details>
          <summary>Which apps can use it?</summary>
          <p>Any app that can make an HTTP request. Point it at the address of your backend.</p>
        </details>
        <details>
          <summary>Why does my Mac show a warning?</summary>
          <p>
            The beta installers are unsigned.{' '}
            <Link className={link} href="/docs/guide/install">
              See what to press
            </Link>
            .
          </p>
        </details>
      </section>
    </div>
  );
}
