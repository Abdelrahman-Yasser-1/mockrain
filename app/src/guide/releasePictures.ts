import errorDark from '../assets/whats-new/error-dark.webp';
import errorLight from '../assets/whats-new/error-light.webp';
import fileDark from '../assets/whats-new/file-dark.webp';
import fileLight from '../assets/whats-new/file-light.webp';
import simulateDark from '../assets/whats-new/simulate-dark.webp';
import simulateLight from '../assets/whats-new/simulate-light.webp';
import trafficDark from '../assets/whats-new/traffic-dark.webp';
import trafficLight from '../assets/whats-new/traffic-light.webp';

/**
 * The pictures of What's new (T17.K4), in both tones. `app/scripts/guide-shots.mjs` takes them. Only What's new imports
 * this, so none of them loads before that page is open.
 */
export const releasePictures = {
  error: { dark: errorDark, light: errorLight },
  file: { dark: fileDark, light: fileLight },
  simulate: { dark: simulateDark, light: simulateLight },
  traffic: { dark: trafficDark, light: trafficLight },
} as const;
export type PictureId = keyof typeof releasePictures;
