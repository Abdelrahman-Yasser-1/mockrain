import shots from '../../public/guide-shots/guide-shots.json';

/** The pictures of the guide's recipes, in `public/`. `app/scripts/guide-shots.mjs` takes them from the app and writes the list. */
export type GuideShot = Readonly<{ id: string; light: string; dark: string; shows: string; width: number; height: number }>;

export const shotsFolder = 'guide-shots';
export const guideShots: readonly GuideShot[] = shots;
export const shotOf = (id: string): GuideShot | undefined => guideShots.find((shot) => shot.id === id);
