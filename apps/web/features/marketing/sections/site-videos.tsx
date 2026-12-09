import { cn } from '@/lib/utils';
import { posterOf, siteVideos, VERTICAL_VIDEOS, type SiteVideoKey } from '../videos';
import { VideoFacade } from '../video-facade';

export interface SiteVideosCopy {
  title: string;
  play: string;
  items: Record<SiteVideoKey, string>;
  descriptions: Record<SiteVideoKey, string>;
}

/** «Míralo en video» (6/12): los videos que haya de `keys`; sin ninguno, nada. */
export function SiteVideos({
  copy,
  keys,
  headingLevel = 'h3',
  className,
}: {
  copy: SiteVideosCopy;
  keys?: readonly SiteVideoKey[];
  headingLevel?: 'h2' | 'h3';
  className?: string;
}) {
  const videos = siteVideos(keys);
  if (videos.length === 0) return null;
  const Heading = headingLevel;
  return (
    <div className={cn('space-y-4', className)}>
      <Heading className="site-h3 m-0">{copy.title}</Heading>
      <ul className="m-0 grid list-none gap-6 p-0 sm:grid-cols-2">
        {videos.map(({ key, id }) => (
          <li key={key} className="space-y-2">
            <VideoFacade
              id={id}
              title={copy.items[key]}
              playLabel={copy.play}
              vertical={VERTICAL_VIDEOS}
              poster={VERTICAL_VIDEOS ? undefined : posterOf(key)}
            />
            <p className="site-body m-0 text-center font-medium">{copy.items[key]}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
