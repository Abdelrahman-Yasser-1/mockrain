import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import Image from 'next/image';
import type { StaticImageData } from 'next/image';
import Link from 'next/link';

import { AnswerSwitch } from '@/components/AnswerSwitch';
import { beforeRelease, firstAnswer, firstSteps } from '@/lib/first-steps';
import { gitConfig } from '@/lib/shared';
import fileDark from '../../../../app/src/assets/whats-new/file-dark.webp';
import fileLight from '../../../../app/src/assets/whats-new/file-light.webp';
import simulateDark from '../../../../app/src/assets/whats-new/simulate-dark.webp';
import simulateLight from '../../../../app/src/assets/whats-new/simulate-light.webp';
import trafficDark from '../../../../app/src/assets/whats-new/traffic-dark.webp';
import trafficLight from '../../../../app/src/assets/whats-new/traffic-light.webp';
import mark from '../../../../docs/brand/familiar/mark.svg';

const themes = { light: 'github-light', dark: 'github-dark' };
const wide = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const heading = 'text-3xl font-semibold tracking-tight text-balance';
const link = 'font-medium underline underline-offset-4 decoration-fd-primary/50 hover:decoration-fd-primary';

type PlaceProps = Readonly<{
  title: string;
  light: StaticImageData;
  dark: StaticImageData;
  alt: string;
  children: React.ReactNode;
}>;

/** One place of the app: what it is for, and its picture in the look of the page. */
function Place({ title, light, dark, alt, children }: PlaceProps) {
  const picture = 'h-auto w-full rounded-xl border';
  return (
    <section className={`${wide} grid items-center gap-x-14 gap-y-6 py-10 lg:grid-cols-[1fr_2fr]`}>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
        {children}
      </div>
      <div>
        <Image src={light} alt={alt} unoptimized className={`${picture} dark:hidden`} />
        <Image src={dark} alt={alt} unoptimized className={`${picture} hidden dark:block`} />
      </div>
    </section>
  );
}

/** Choose an answer, see the app, then do it: three commands and the answer to expect (T17.W8). */
export default function HomePage() {
  return (
    <div className="flex-1 text-[17px] leading-relaxed">
      <section className="bg-[#eeedff] dark:bg-[#15162f]">
        <div className={`${wide} py-14 sm:py-20`}>
          <div className="mb-12 flex items-center justify-between gap-12">
            <div>
              <h1 className="max-w-3xl text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
                Choose what your backend answers
              </h1>
              <p className="mt-6 max-w-[38rem] text-lg">
                Mockrain runs a fake backend on your computer, for any app or framework. Switch a route to an error, and your
                app gets it on its next call.
              </p>
              <div className="mt-8 flex flex-wrap gap-3 text-base font-medium">
                <a href="#start" className="rounded-lg bg-[#5951df] px-6 py-2.5 text-white hover:bg-[#4840c5]">
                  Start a backend
                </a>
                <Link href="/docs" className="rounded-lg border border-[#5951df] px-6 py-2.5 hover:bg-[#5951df]/10">
                  Read the docs
                </Link>
              </div>
            </div>
            {/* The name in the header says what the mark is, so it is decorative. */}
            <Image src={mark} alt="" width={330} height={293} unoptimized priority className="shrink-0 max-lg:hidden" />
          </div>
          <AnswerSwitch />
        </div>
      </section>

      <div className="py-10">
        <Place
          title="See each call your app makes"
          light={trafficLight}
          dark={trafficDark}
          alt="Traffic: one call to /api/v1/products with status 500, and the reason that it got this answer"
        >
          <p className="mt-3">
            Traffic shows a call as it arrives, with the request, the response and why it was chosen. Send it again, or save
            its answer to the route.
          </p>
          <p className="mt-3">
            <Link href="/docs/guide/traffic" className={link}>Inspect calls</Link>
          </p>
        </Place>
        <Place
          title="Test a slow or broken network"
          light={simulateLight}
          dark={simulateDark}
          alt="Simulate: the connection is set to Slow 3G"
        >
          <p className="mt-3">
            Simulate makes every answer slow, lets some calls fail, or goes offline. It works at once, without a change in
            your app.
          </p>
          <p className="mt-3">
            <Link href="/docs/guide/recipe-offline-slow" className={link}>Try your app offline</Link>
          </p>
        </Place>
        <Place
          title="Answer with an image or a document"
          light={fileLight}
          dark={fileDark}
          alt="A route that answers with a PNG image of 640 by 480 pixels, with a preview"
        >
          <p className="mt-3">
            Mockrain makes the file: an image, a PDF, a Word document or a table, with the size and the words you choose.
          </p>
          <p className="mt-3">
            <Link href="/docs/guide/response-files" className={link}>Send a file</Link>
          </p>
        </Place>
      </div>

      <section className="bg-[#f7f8fb] dark:bg-[#1b1e26]">
        <div className={`${wide} grid gap-x-16 gap-y-12 py-20 md:grid-cols-2`}>
          <div>
            <h2 className={heading}>Bring the API you have</h2>
            <p className="mt-4">
              Import an OpenAPI file, a Postman, Insomnia or Bruno collection, a Mockoon environment, a HAR file or cURL
              commands. You see what changes before anything is written.
            </p>
            <p className="mt-4">
              <Link href="/docs/guide/import-collections" className={link}>Import a collection</Link>
            </p>
          </div>
          <div>
            <h2 className={heading}>Connect the app you build</h2>
            <p className="mt-4">Each page has the address and the code to paste, for a simulator, an emulator or a phone.</p>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
              <li><Link href="/docs/guide/quickstart-react-native" className={link}>React Native</Link></li>
              <li><Link href="/docs/guide/quickstart-flutter" className={link}>Flutter</Link></li>
              <li><Link href="/docs/guide/quickstart-swift" className={link}>Swift</Link></li>
              <li><Link href="/docs/guide/quickstart-kotlin" className={link}>Kotlin</Link></li>
              <li><Link href="/docs/guide/quickstart-web-vite" className={link}>Vite</Link></li>
              <li><Link href="/docs/guide/quickstart-web-next" className={link}>Next.js</Link></li>
            </ul>
          </div>
        </div>
      </section>

      <section id="start" className={`${wide} grid scroll-mt-14 gap-x-16 gap-y-8 py-20 lg:grid-cols-[2fr_3fr]`}>
        <div>
          <h2 className={heading}>Start a backend and ask it something</h2>
          <p className="mt-4">You need Node 24.3 or newer.</p>
          <p className="mt-4">
            {beforeRelease.text}{' '}
            <a href={`https://github.com/${gitConfig.user}/${gitConfig.repo}`} className={link}>Get the repository</a>, run{' '}
            <code>yarn install</code> in it, and type <code>{beforeRelease.command}</code> where a step says{' '}
            <code>npx mockrain</code>.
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
