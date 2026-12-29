import Image from 'next/image';
import ice from '@/app/icon.svg';
import silver from '../../../docs/brand/familiar/icon-dark.svg';

export function BrandIcon() {
  return (
    <>
      <Image src={ice} alt="" width={24} height={24} unoptimized className="dark:hidden" />
      <Image src={silver} alt="" width={24} height={24} unoptimized className="hidden dark:block" />
    </>
  );
}
