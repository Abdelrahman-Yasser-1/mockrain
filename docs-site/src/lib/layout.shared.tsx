import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BrandIcon } from '@/components/BrandIcon';

import { appName, gitConfig } from './shared';

export function baseOptions(title = appName): BaseLayoutProps {
  return {
    nav: {
      title: (
        <>
          {/* The name beside it says what the mark is, so it is decorative. */}
          <BrandIcon />
          {title}
        </>
      ),
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
