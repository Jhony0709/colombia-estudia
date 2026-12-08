import { Composition, Still } from 'remotion';
import { Video, repasoFor } from './Video';
import { FPS, H, W } from './theme';
import { TIMINGS } from './timings';
import { Miniatura } from './yt/Miniatura';
import { Youtube, framesDe } from './yt/Youtube';
import { YT } from './yt/timings';

// Una composición por tema y voz con tiempos listos (src/timings/<tema>--<voz>.json).
// YouTube (8/12): por guion, el horizontal, el Short y la miniatura (src/yt/timings/<id>.json).
export const RemotionRoot = () => (
  <>
    {Object.keys(TIMINGS).map((key) => (
      <Composition
        key={key}
        id={`Repaso-${key.replace('--', '-')}`}
        component={Video}
        defaultProps={{ repaso: key }}
        durationInFrames={(repasoFor(key)?.escenas ?? []).reduce((sum, s) => sum + s.frames, 0)}
        fps={FPS}
        width={W}
        height={H}
      />
    ))}
    {Object.keys(YT).flatMap((id) => [
      <Composition
        key={id}
        id={`YT-${id}`}
        component={Youtube}
        defaultProps={{ id }}
        durationInFrames={framesDe(id, false)}
        fps={FPS}
        width={W}
        height={H}
      />,
      <Composition
        key={`${id}-v`}
        id={`YT-${id}-short`}
        component={Youtube}
        defaultProps={{ id }}
        durationInFrames={framesDe(id, true)}
        fps={FPS}
        width={H}
        height={W}
      />,
      <Still
        key={`${id}-m`}
        id={`YT-${id}-miniatura`}
        component={Miniatura}
        defaultProps={{ id }}
        width={1280}
        height={720}
      />,
    ])}
  </>
);
