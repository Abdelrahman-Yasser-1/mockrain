import Image from 'next/image';
import Link from 'next/link';

import mark from '@/app/icon.svg';
import { links, version } from '@/lib/release';
import { product } from '@/lib/shared';

const groups = [
  { title: 'Product', items: [
    { text: 'Download', href: '/#download' },
    { text: 'Changelog', href: links.changelog },
    { text: 'All releases', href: links.releases },
  ] },
  { title: 'Docs', items: [
    { text: 'Start here', href: '/docs' },
    { text: 'Guide', href: '/docs/guide' },
    { text: 'Package and commands', href: '/docs/package/install' },
  ] },
  { title: 'Project', items: [
    { text: 'Source code', href: links.repo },
    { text: 'Report a problem', href: links.issues },
    { text: 'MIT licence', href: links.licence },
  ] },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t text-[15px]">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[2fr_3fr]">
        <div>
          <p className="flex items-center gap-2.5 text-lg font-semibold">
            {/* The name beside it says what the mark is, so it is decorative. */}
            <Image src={mark} alt="" width={28} height={28} unoptimized />
            {product}
          </p>
          <p className="mt-3 text-fd-muted-foreground">Fake backends, on your computer.</p>
          <p className="mt-1 text-fd-muted-foreground">Version {version}</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {groups.map(({ title, items }) => (
            <div key={title}>
              <h2 className="font-semibold">{title}</h2>
              <ul className="mt-3 space-y-2">
                {items.map(({ text, href }) => (
                  <li key={text}><Link href={href} className="text-fd-muted-foreground hover:text-fd-foreground hover:underline underline-offset-4">{text}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
