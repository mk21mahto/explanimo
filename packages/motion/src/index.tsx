import type { Storyboard } from "@explanimo/shared/drawing";
import { Composition, registerRoot } from "remotion";
import { StoryVideo } from "./StoryVideo.tsx";
import { estimateTiming, FPS, totalFrames, type TimedScene } from "./timing.ts";

const empty: { storyboard: Storyboard; timing?: TimedScene[] } = { storyboard: { title: "", scenes: [] } };

registerRoot(() => (
  <Composition
    id="Story"
    component={StoryVideo}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={1}
    defaultProps={empty}
    calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(props.timing ?? estimateTiming(props.storyboard)) })}
  />
));
