import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import Image from 'next/image';
import Link from 'next/link';

import mark from '@/app/icon.svg';
import { firstAnswer, firstSteps } from '@/lib/first-steps';

const themes = { light: 'github-light', dark: 'github-dark' };
const link = 'font-medium underline underline-offset-4 decoration-fd-primary/40 hover:decoration-fd-primary';

/** The first page is one thing to do that proves it works: three commands and the answer to expect (T17.W8). */
export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:py-16">
      <div className="flex items-center gap-4">
        <Image src={mark} alt="" width={56} height={56} unoptimized priority />
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Start a backend and ask it something</h1>
      </div>
      <p className="mt-5 text-fd-muted-foreground">
        Mockrain runs a fake backend on your computer, for any app or framework. Try it in an empty folder. You need Node
        24.3 or newer.
      </p>

      <ol className="mt-8 list-decimal space-y-5 pl-6 marker:text-fd-muted-foreground">
        {firstSteps.map(({ title, command }) => (
          <li key={command} className="pl-1">
            {title}
            <ServerCodeBlock code={command} lang="bash" themes={themes} codeblock={{ className: 'my-2' }} />
          </li>
        ))}
      </ol>

      <h2 className="mt-8 text-lg font-semibold">The answer to expect</h2>
      <ServerCodeBlock
        code={firstAnswer}
        lang="json"
        themes={themes}
        codeblock={{ className: 'my-2 border-fd-primary/50 [&_code]:whitespace-pre-wrap [&_code]:break-words' }}
      />

      <p className="mt-6">
        You have a backend. Next, <Link href="/docs/guide/connect" className={link}>connect your app</Link> to it, or{' '}
        <Link href="/docs/guide/install" className={link}>install the desktop app</Link> to change its responses and see
        each call. <Link href="/docs" className={link}>Read the docs</Link> for the rest.
      </p>
    </main>
  );
}
