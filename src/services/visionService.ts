import { env, pipeline } from "@huggingface/transformers";

import type { DetectedObject, SceneAnalysis } from "@/types/sightsync";

env.allowLocalModels = false;
env.useBrowserCache = true;

type RawDetection = {
  label?: string;
  score?: number;
  box?: {
    xmin?: number;
    ymin?: number;
    xmax?: number;
    ymax?: number;
  };
};

type Detector = (
  image: string,
  options?: { threshold?: number },
) => Promise<RawDetection[]>;

let detectorPromise: Promise<Detector> | null = null;

async function getDetector(): Promise<Detector> {
  if (!detectorPromise) {
    detectorPromise = pipeline(
      "object-detection",
      "Xenova/yolos-tiny",
    ) as unknown as Promise<Detector>;
  }

  return detectorPromise;
}

export async function warmupVisionModel(): Promise<void> {
  await getDetector();
}

const labelAliases: Record<string, string> = {
  backpack: "Backpack",
  "cell phone": "Phone",
  chair: "Chair",
  couch: "Sofa",
  cup: "Cup",
  laptop: "Laptop",
  handbag: "Handbag",
  "dining table": "Table",
  bottle: "Bottle",
  book: "Book",
  suitcase: "Suitcase",
  bicycle: "Bicycle",
  car: "Car",
  motorcycle: "Motorcycle",
  bus: "Bus",
  truck: "Truck",
  person: "Person",
  tv: "TV",
  keyboard: "Keyboard",
  mouse: "Mouse",
  "remote control": "Remote",
  "potted plant": "Plant",
};

const obstacleLabels = new Set([
  "chair",
  "couch",
  "dining table",
  "suitcase",
  "backpack",
  "bicycle",
  "car",
  "motorcycle",
  "bus",
  "truck",
]);

function positionFor(
  centerX: number,
  _centerY: number,
  width: number,
  _height: number,
): DetectedObject["position"] {
  const ratio = centerX / width;

  if (ratio < 0.36) return "left";
  if (ratio > 0.64) return "right";

  return "center";
}

function verticalFor(
  centerY: number,
  height: number,
): DetectedObject["vertical"] {
  const ratio = centerY / height;

  if (ratio < 0.34) return "upper";
  if (ratio > 0.66) return "lower";

  return "middle";
}

function readablePosition(object: DetectedObject): string {
  const horizontal =
    object.position === "center"
      ? "ahead"
      : object.position === "left"
        ? "slightly left"
        : "slightly right";

  if (object.vertical === "lower") {
    return `${horizontal}, in the lower part of the view`;
  }

  return horizontal;
}

function sceneTitle(objects: DetectedObject[]): string {
  const labels = new Set(
    objects.map((object) => object.label.toLowerCase()),
  );

  if (labels.has("person") && objects.length === 1) {
    return "Person detected";
  }

  if (
    labels.has("chair") ||
    labels.has("couch") ||
    labels.has("dining table") ||
    labels.has("laptop")
  ) {
    return "Indoor scene detected";
  }

  if (
    labels.has("car") ||
    labels.has("bus") ||
    labels.has("truck") ||
    labels.has("bicycle")
  ) {
    return "Outdoor objects detected";
  }

  return objects.length > 0
    ? "Scene understood"
    : "No clear objects detected";
}

function buildGuidance(
  objects: DetectedObject[],
  hazards: string[],
): string {
  if (hazards.length > 0) {
    return `Caution. ${hazards[0]} Keep your pace slow and recheck the view before moving.`;
  }

  if (objects.length === 0) {
    return "No clear object was detected. Move the camera slowly across the scene and scan again.";
  }

  const first = objects[0]!;

  return `${first.label} detected ${readablePosition(first)}. ${
    objects.length > 1
      ? `${objects.length} objects are visible in the current view.`
      : ""
  }`.trim();
}

export async function analyzeFrame(
  dataUrl: string,
  width: number,
  height: number,
): Promise<SceneAnalysis> {
  const detector = await getDetector();

  const results = await detector(dataUrl, {
    threshold: 0.35,
  });

  const objects = results
    .filter(
      (result) =>
        typeof result.label === "string" &&
        typeof result.score === "number" &&
        result.box &&
        typeof result.box.xmin === "number" &&
        typeof result.box.ymin === "number" &&
        typeof result.box.xmax === "number" &&
        typeof result.box.ymax === "number",
    )
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 8)
    .map((result, index) => {
      const box = result.box!;

      const centerX =
        ((box.xmin ?? 0) + (box.xmax ?? 0)) / 2;

      const centerY =
        ((box.ymin ?? 0) + (box.ymax ?? 0)) / 2;

      const rawLabel = result.label!.toLowerCase();

      return {
        id: `${rawLabel}-${index}`,

        label:
          labelAliases[rawLabel] ??
          rawLabel.replace(/\b\w/g, (letter) =>
            letter.toUpperCase(),
          ),

        score: result.score ?? 0,

        position: positionFor(
          centerX,
          centerY,
          width,
          height,
        ),

        vertical: verticalFor(
          centerY,
          height,
        ),

        box: {
          xmin: box.xmin ?? 0,
          ymin: box.ymin ?? 0,
          xmax: box.xmax ?? 0,
          ymax: box.ymax ?? 0,
        },
      } satisfies DetectedObject;
    });

  const hazards = objects
    .filter((object) => {
      const raw = object.label.toLowerCase();

      return (
        obstacleLabels.has(raw) &&
        object.vertical === "lower"
      );
    })
    .slice(0, 2)
    .map(
      (object) =>
        `Potential obstacle: ${object.label.toLowerCase()} ${readablePosition(object)}`,
    );

  const averageScore =
    objects.length > 0
      ? objects.reduce(
          (sum, object) => sum + object.score,
          0,
        ) / objects.length
      : null;

  return {
    title: sceneTitle(objects),
    objects,
    hazards,
    guidance: buildGuidance(
      objects,
      hazards,
    ),
    modelConfidence: averageScore,
    capturedAt: new Date().toISOString(),
  };
}

export function objectPositionText(
  object: DetectedObject,
): string {
  return readablePosition(object);
}