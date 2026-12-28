import { RootProvider } from 'fumadocs-ui/provider/next';
import './global.css';
import { Figtree } from 'next/font/google';
import { appName } from '@/lib/shared';
import type { Metadata } from 'next';
import { siteUrl } from '@/lib/site-url';

const figtree = Figtree({
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: { default: appName, template: `%s | ${appName}` },
  description: 'A fake backend on your computer, for any app or framework. Choose what each route answers.',
  metadataBase: siteUrl(process.env),
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={figtree.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  );
}
