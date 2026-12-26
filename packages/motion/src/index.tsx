import type { Storyboard } from "@explanimo/shared/drawing";
import { Composition, registerRoot } from "remotion";
import { StoryVideo } from "./StoryVideo.tsx";
import { estimateTiming, FPS, totalFrames } from "./timing.ts";

const empty: Storyboard = { title: "", scenes: [] };

registerRoot(() => (
  <Composition
    id="Story"
    component={StoryVideo}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ storyboard: empty }}
    calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(estimateTiming(props.storyboard)) })}
  />
));
