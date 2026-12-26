import type { DrawingScene } from "@explanimo/shared/drawing";

/** Hand-made scenes that show Gemini what a good drawing is. Drawings that Micky likes can be added here. */
export const exampleScenes: DrawingScene[] = [
  {
    id: "habit",
    heading: "Small drops add up",
    narration: "Every coin you save looks tiny. But week after week the jar fills, and one day it can pay for the trip.",
    background: "warm",
    ground: "floor",
    parts: [
      { id: "saver", type: "person", at: [2.4, 8], size: 5.4, color: "blue", pose: "reach", faces: "right", standing: true },
      { id: "jar", type: "jar", at: [7.6, 7], size: 6.4, color: "yellow", standing: true },
      { id: "coin", type: "icon", at: [5, 2.4], size: 1.8, color: "orange", icon: "coins" },
      { id: "trip", type: "icon", at: [10.4, 2.2], size: 2.2, color: "blue", icon: "airplane" },
      { id: "word", type: "label", at: [2.6, 1.2], color: "navy", text: "One coin" },
    ],
    moves: [
      { part: "coin", do: "move", to: [7.6, 2.4], when: "Every coin" },
      { part: "word", do: "highlight", when: "looks tiny" },
      { part: "jar", do: "fill", when: "the jar fills" },
      { part: "trip", do: "appear", when: "one day" },
      { part: "saver", do: "highlight", when: "the trip" },
    ],
  },
  {
    id: "sleep",
    heading: "Your brain cleans up",
    narration: "While you sleep, your brain stays busy. It lets go of small details and keeps what matters for tomorrow.",
    background: "night",
    ground: "none",
    parts: [
      { id: "head", type: "head", at: [5, 7], size: 8.6, color: "blue", faces: "right" },
      { id: "brain", type: "brain", at: [4.7, 5.6], size: 4.2, color: "purple", overlaps: ["head"] },
      { id: "details", type: "particles", at: [4.7, 5.6], size: 3.4, color: "yellow", overlaps: ["head", "brain"] },
      { id: "moon", type: "moon", at: [10, 2.2], size: 2.4, color: "yellow" },
      { id: "keep", type: "icon", at: [4.7, 5.6], size: 1.9, color: "purple", icon: "star", overlaps: ["head", "brain", "details"] },
      { id: "word", type: "label", at: [9.9, 9.6], color: "white", text: "Kept" },
    ],
    moves: [
      { part: "brain", do: "highlight", when: "stays busy" },
      { part: "details", do: "scatter", when: "lets go" },
      { part: "details", do: "fade", when: "small details" },
      { part: "keep", do: "appear", when: "keeps" },
      { part: "word", do: "appear", when: "what matters" },
    ],
  },
];
