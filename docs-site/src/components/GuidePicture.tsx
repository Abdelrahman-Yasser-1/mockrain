import { ImageZoom, Lightbox } from 'fumadocs-ui/components/image-zoom';
import { shotsFolder, type GuideShot } from '@/lib/guide-shots';

/**
 * The picture of a recipe, in the tone of the page. The text is small at this width, so a click or Enter shows it
 * large. `Lightbox` makes the picture a button: without it only a mouse can open it.
 */
export function GuidePicture({ shot }: Readonly<{ shot: GuideShot }>) {
  return (
    <figure className="not-prose mb-8">
      <Lightbox>
        {(['light', 'dark'] as const).map((tone) => (
          <div key={tone} className={tone === 'light' ? 'dark:hidden' : 'hidden dark:block'}>
            <ImageZoom
              src={`/${shotsFolder}/${shot[tone]}`}
              alt={shot.shows}
              width={shot.width}
              height={shot.height}
              sizes="(max-width: 768px) 100vw, 860px"
              className="rounded-lg border"
            />
          </div>
        ))}
      </Lightbox>
      <figcaption className="mt-2 text-sm text-fd-muted-foreground">{shot.shows}</figcaption>
    </figure>
  );
}
