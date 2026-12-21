"use client";

import FlagVisual from "./FlagVisual.jsx";
import EmojiVisual from "./EmojiVisual.jsx";
import MapVisual from "./MapVisual.jsx";
import ImageVisual from "./ImageVisual.jsx";
import AudioVisual from "./AudioVisual.jsx";

const VISUALS = {
  flag: FlagVisual,
  emoji: EmojiVisual,
  map: MapVisual,
  image: ImageVisual,
  audio: AudioVisual,
};

export default function QuestionVisual({ type, visual, ...rest }) {
  const C = VISUALS[type];
  if (!C || !visual) return null;
  return <C visual={visual} {...rest} />;
}
