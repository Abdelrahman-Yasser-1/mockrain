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
        { text: 'Download', url: '/#download' },
        { text: 'Changelog', url: links.changelog },
      ]}
    >
      {children}
      <SiteFooter />
    </HomeLayout>
  );
}
