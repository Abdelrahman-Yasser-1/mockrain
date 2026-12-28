'use client';

import { useRef } from 'react';

import { useSeen } from './use-motion';

/** The colours of the drops of the mark. */
const colours = ['linear-gradient(#10066e00,#3532ef 40%,#2dc2ff)', 'linear-gradient(#3313ca00,#7237ff 40%,#ae66ff)', 'linear-gradient(#5922de00,#9c44fb 40%,#e093ff)'];

/** Spread over the width without a pattern that the eye finds, and the same on the server and in the browser. */
const drops = Array.from({ length: 26 }, (_, index) => ({
  left: (index * 61.8) % 112,
  size: 5 + ((index * 7) % 9),
  length: 48 + ((index * 37) % 88),
  delay: (index * 0.137) % 1.9,
  colour: colours[index % colours.length],
}));

/** The rain of the mark: one shower, when the place comes into view. It says nothing, so it is hidden from a screen reader. */
export function Rain() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  return (
    <div ref={box} aria-hidden className={`rain pointer-events-none absolute inset-0 overflow-hidden ${seen ? 'falling' : ''}`}>
      {drops.map(({ left, size, length, delay, colour }) => (
        <span key={left} style={{ left: `${left.toFixed(1)}%`, width: size, height: length, background: colour, animationDelay: `${delay.toFixed(2)}s` }} />
      ))}
    </div>
  );
}
