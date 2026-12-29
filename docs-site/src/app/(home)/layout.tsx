import './home.css';
import { HomeLayout } from 'fumadocs-ui/layouts/home';

import { SiteFooter } from '@/components/SiteFooter';
import { baseOptions } from '@/lib/layout.shared';
import { links } from '@/lib/release';
import { product } from '@/lib/shared';

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <HomeLayout
      {...baseOptions(product)}
      links={[
        { text: 'Docs', url: '/docs' },
        { text: 'Guides', url: '/docs/guide' },
        { text: 'Changelog', url: links.changelog },
        { type: 'button', text: 'Download', url: '/#download' },
      ]}
    >
      {children}
      <SiteFooter />
    </HomeLayout>
  );
}
