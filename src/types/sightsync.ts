export type Screen =
  | "home"
  | "understand"
  | "find"
  | "navigate"
  | "memory"
  | "history";

export type HistoryKind =
  | "scan"
  | "hazard"
  | "search"
  | "navigation"
  | "voice"
  | "memory";

export type HistoryEntry = {
  id: string;
  kind: HistoryKind;
  title: string;
  detail: string;
  time: string;
};

export type DetectedObject = {
  id: string;
  label: string;
  score: number;
  position: "left" | "center" | "right";
  vertical: "upper" | "middle" | "lower";
  box: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
  };
};

export type SceneAnalysis = {
  title: string;
  objects: DetectedObject[];
  hazards: string[];
  guidance: string;
  modelConfidence: number | null;
  capturedAt: string;
};

export type MemoryItem = {
  id: string;
  item: string;
  place: string;
  position: string;
  score: number;
  lastSeenAt: string;
};
