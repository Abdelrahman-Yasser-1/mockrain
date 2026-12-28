import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import { Download } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import errorDark from '@/assets/home/error-dark.webp';
import errorLight from '@/assets/home/error-light.webp';
import { ImportStream } from '@/components/home/ImportStream';
import { LiveDemo } from '@/components/home/LiveDemo';
import { Rain } from '@/components/home/Rain';
import { Screen, Tour } from '@/components/home/Tour';
import { firstAnswer, firstSteps } from '@/lib/first-steps';
import { checksums, downloads, homebrew, links, macInstall, version } from '@/lib/release';
import mark from '../../../../docs/brand/familiar/mark.svg';

const themes = { light: 'github-light', dark: 'github-dark' };
const wide = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
/** The pictures of the app get all the room that there is. */
const widest = 'mx-auto w-full max-w-[92rem] px-3 sm:px-6';
const heading = 'text-3xl font-semibold tracking-tight text-balance sm:text-4xl';
const link = 'font-medium underline underline-offset-4 decoration-fd-primary/50 hover:decoration-fd-primary';

const testExample = `import { setupMockrainBackend } from 'mockrain/test';

const backend = setupMockrainBackend({ source: './shop' });

test('lists products', async () => {
  const response = await fetch(\`\${backend.url}/products\`);
  expect(response.status).toBe(200);
});`;

function Command({ code }: Readonly<{ code: string }>) {
  return <ServerCodeBlock code={code} lang="bash" themes={themes} codeblock={{ className: 'wrap-lines my-0' }} />;
}

/** What it is, a try of it, what it does, and how to get it (T17.W8). */
export default function HomePage() {
  return (
    <div className="flex-1 text-[17px] leading-relaxed">
      <section className="relative bg-[#eeedff] dark:bg-[#15162f]">
        <Rain />
        <div className={`${wide} relative pt-14 sm:pt-20`}>
          <div className="grid items-end gap-x-14 gap-y-7 lg:grid-cols-[7fr_5fr]">
            <h1 className="text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[4.25rem]">
              Choose what your backend answers
            </h1>
            <div>
              <p className="text-lg">
                Mockrain runs a fake backend on your computer, for any app or framework. Switch a route to an error, and your
                app gets it on its next call.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 text-base font-medium">
                <a href="#download" className="inline-flex items-center gap-2 rounded-lg bg-[#5951df] px-5 py-2.5 text-white hover:bg-[#4840c5]">
                  <Download aria-hidden className="size-[1.1em]" />
                  Download the beta
                </a>
                <Link href="/docs" className="rounded-lg border border-[#5951df] px-5 py-2.5 hover:bg-[#5951df]/10">
                  Read the docs
                </Link>
              </div>
              <p className="mt-4 text-[15px] text-fd-muted-foreground">Free and open source, for macOS, Windows and Linux.</p>
            </div>
          </div>
        </div>
        {/* Half of the picture stands on the next part of the page. */}
        <div className="relative mt-12 bg-[linear-gradient(transparent_55%,var(--color-fd-background)_55%)] sm:mt-16">
          <div className={`${widest} settle`}>
            <Screen
              light={errorLight}
              dark={errorDark}
              alt="The app: the routes of a shop, one of them set to Server error, and the error that it sends"
              first
            />
          </div>
        </div>
      </section>

      <section className={`${wide} py-20 sm:py-28`}>
        <div className="mb-10 grid gap-x-14 gap-y-4 lg:grid-cols-[7fr_5fr]">
          <h2 className={heading}>Try it: you are the backend</h2>
          <p>Choose an answer and see what an app does with it. These are the real answers of Mockrain, and the slow one is slow.</p>
        </div>
        <LiveDemo />
      </section>

      <section className="pb-20 sm:pb-28">
        <div className={`${wide} mb-8 text-center`}>
          <h2 className={heading}>Everything your app needs from a backend</h2>
        </div>
        <div className={widest}><Tour /></div>
      </section>

      <section className="bg-[#f7f8fb] dark:bg-[#1b1e26]">
        <div className={`${wide} py-20 sm:py-24`}>
          <div className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
            <div>
              <h2 className={heading}>Use the same backend in your tests</h2>
              <p className="mt-4">
                The test kit starts it inside Jest or Vitest, on a free port and with a clean copy of the data. Nothing is
                shared between two runs.
              </p>
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                <Link href="/docs/package/test-kit" className={link}>Set up the test kit</Link>
                <Link href="/docs/guide/recipe-collection-ci" className={link}>Run requests in CI</Link>
              </p>
            </div>
            <div className="min-w-0">
              <ServerCodeBlock code={testExample} lang="ts" themes={themes} codeblock={{ title: 'products.test.ts', className: 'my-0' }} />
            </div>
          </div>
        </div>
      </section>

      <section className={`${wide} grid items-center gap-x-16 gap-y-12 py-20 sm:py-28 lg:grid-cols-2`}>
        <div>
          <h2 className={heading}>Bring the API you have</h2>
          <p className="mt-4">
            Import OpenAPI, Postman, Insomnia, Bruno, Mockoon, a HAR file or cURL commands. You see what changes before
            anything is written.
          </p>
          <p className="mt-4">
            <Link href="/docs/guide/import-collections" className={link}>Import a collection</Link>
          </p>
          <h2 className="mt-12 text-2xl font-semibold tracking-tight">Connect the app you build</h2>
          <p className="mt-3">Copy the address and the code, for a simulator, an emulator or a phone.</p>
          <ul className="mt-4 grid max-w-md grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            <li><Link href="/docs/guide/quickstart-react-native" className={link}>React Native</Link></li>
            <li><Link href="/docs/guide/quickstart-flutter" className={link}>Flutter</Link></li>
            <li><Link href="/docs/guide/quickstart-swift" className={link}>Swift</Link></li>
            <li><Link href="/docs/guide/quickstart-kotlin" className={link}>Kotlin</Link></li>
            <li><Link href="/docs/guide/quickstart-web-vite" className={link}>Vite</Link></li>
            <li><Link href="/docs/guide/quickstart-web-next" className={link}>Next.js</Link></li>
          </ul>
        </div>
        <ImportStream />
      </section>

      <section id="download" className="relative scroll-mt-14 bg-[#0b0c3f] text-[#f7f8fb]">
        <Rain />
        <div className={`${wide} relative py-20 sm:py-24`}>
          <div className="flex items-center justify-between gap-12">
            <div>
              <h2 className={heading}>Get Mockrain</h2>
              <p className="mt-4 max-w-[38rem] text-[#d5d8ea]">
                Version {version}. It is a beta, so things can still change before 1.0.0.
              </p>
            </div>
            <Image src={mark} alt="" width={150} height={133} unoptimized className="shrink-0 max-sm:hidden" />
          </div>
          <div className="dark mt-10 text-fd-foreground">
            <h3 className="text-xl font-semibold">On a Mac, without a warning</h3>
            <p className="mt-1 mb-3 text-[#d5d8ea]">
              Paste this in Terminal. It gets the app, checks the file and puts it in your applications.
            </p>
            <Command code={macInstall} />
          </div>
          <h3 className="mt-10 mb-4 text-xl font-semibold">Or download a file</h3>
          <ul className="grid gap-px overflow-hidden rounded-xl border border-[#2a2b6e] bg-[#2a2b6e] md:grid-cols-3">
            {downloads.map(({ system, kinds }) => (
              <li key={system} className="bg-[#111250] p-6">
                <h4 className="text-lg font-semibold">{system}</h4>
                <ul className="mt-4 space-y-2">
                  {kinds.map(({ label, name, href }) => (
                    <li key={name}>
                      <a
                        href={href}
                        className="flex items-center justify-between gap-3 rounded-lg bg-[#5951df] px-4 py-2.5 font-medium text-white hover:bg-[#6d66ea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        <span><span className="sr-only">Download for {system}: </span>{label}</span>
                        <Download aria-hidden className="size-[1.1em] shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[#d5d8ea]">
            The files are not signed yet, so your system warns you about them the first time.{' '}
            <Link href="/docs/guide/install" className="font-medium text-white underline underline-offset-4">See what to press</Link>, and{' '}
            <a href={checksums.href} className="font-medium text-white underline underline-offset-4">check your file</a>.
          </p>
          <div className="dark mt-10 grid gap-x-10 gap-y-6 text-fd-foreground lg:grid-cols-2">
            <div className="min-w-0">
              <h3 className="mb-3 font-semibold">On a Mac, with Homebrew</h3>
              <Command code={homebrew} />
            </div>
            <div className="min-w-0">
              <h3 className="mb-3 font-semibold">In a terminal, with Node 24.3 or newer</h3>
              <Command code="npx mockrain" />
            </div>
          </div>
        </div>
      </section>

      <section id="start" className={`${wide} grid scroll-mt-14 gap-x-16 gap-y-8 py-20 sm:py-24 lg:grid-cols-[2fr_3fr]`}>
        <div>
          <h2 className={heading}>Start a backend and ask it something</h2>
          <p className="mt-4">
            You need Node 24.3 or newer. There is nothing to install: <code className="text-[0.88em]">npx</code> gets the package from npm.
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
            You have a backend. Next, <Link href="/docs/guide/connect" className={link}>connect your app</Link> to it, or{' '}
            <Link href="/docs/guide/endpoints" className={link}>change what a route sends</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
