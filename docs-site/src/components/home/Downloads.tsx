import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import { Download } from 'lucide-react';
import Link from 'next/link';

import { checksums, downloads, homebrew, macInstall, version } from '@/lib/release';
import { product } from '@/lib/shared';

const themes = { light: 'github-light', dark: 'github-dark' };

function Command({ code }: Readonly<{ code: string }>) {
  return <ServerCodeBlock code={code} lang="bash" themes={themes} codeblock={{ className: 'wrap-lines my-0' }} />;
}

export function Downloads() {
  return (
    <section className="download">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <h2 className="section-title">Get {product}</h2>
        <p className="mt-4 max-w-[38rem]">
          Free and open source, for macOS, Windows and Linux. Version {version}. It is a beta, so things can still change before
          1.0.0.
        </p>
        <div className="mt-10 text-fd-foreground">
          <h3 className="text-xl font-semibold">On a Mac, without a warning</h3>
          <p className="mt-1 mb-3">Paste this in Terminal. It gets the app, checks the file and puts it in your applications.</p>
          <Command code={macInstall} />
        </div>
        <h3 className="mt-10 mb-4 text-xl font-semibold">Or download a file</h3>
        <ul className="grid gap-px overflow-hidden rounded-xl border border-fd-border bg-fd-border md:grid-cols-3">
          {downloads.map(({ system, kinds }) => (
            <li key={system} className="bg-fd-background p-6">
              <h4 className="text-lg font-semibold">{system}</h4>
              <ul className="mt-4 space-y-2">
                {kinds.map(({ label, name, href }) => (
                  <li key={name}>
                    <a href={href} className="file-link">
                      <span>
                        <span className="sr-only">Download for {system}: </span>
                        {label}
                      </span>
                      <Download aria-hidden className="size-[1.1em] shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          The files are not signed yet, so your system warns you about them the first time.{' '}
          <Link href="/docs/guide/install" className="site-link">
            See what to press
          </Link>
          , and{' '}
          <a href={checksums.href} className="site-link">
            check your file
          </a>
          .
        </p>
        <div className="mt-10 grid gap-x-10 gap-y-6 text-fd-foreground lg:grid-cols-2">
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
  );
}
