import { sidebarTree } from '@/lib/sidebar';
import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsLayout tree={sidebarTree(source.getPageTree())} {...baseOptions()}>
      {children}
    </DocsLayout>
  );
}
