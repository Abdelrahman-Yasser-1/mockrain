import Image from 'next/image';
import Link from 'next/link';

import mark from '@/app/icon.svg';

export default function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center text-center flex-1 gap-6 px-4">
      <Image src={mark} alt="" width={96} height={96} unoptimized priority />
      <h1 className="text-4xl font-bold tracking-tight">Mockrain</h1>
      <p className="text-fd-muted-foreground max-w-md">
        Fake backends with saved responses, for any app or framework. The same docs cover the Mockrain
        app and the <code>mockrain</code> package you can add to a project.
      </p>
      <Link
        href="/docs"
        className="rounded-full bg-fd-primary text-fd-primary-foreground px-6 py-2 text-sm font-semibold hover:opacity-90 transition-opacity"
      >
        Read the docs
      </Link>
    </div>
  );
}
