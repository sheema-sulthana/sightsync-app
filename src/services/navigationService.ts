import type { DetectedObject } from "@/types/sightsync";

export function buildNavigationSteps(object: DetectedObject): string[] {
  const horizontal =
    object.position === "left"
      ? "slightly left"
      : object.position === "right"
        ? "slightly right"
        : "straight ahead";

  return [
    `Keep the camera pointed at the ${object.label.toLowerCase()}.`,
    `Move slowly ${horizontal}.`,
    "Stop if the object moves out of view or a new obstacle appears.",
    `You are close when the ${object.label.toLowerCase()} fills more of the camera view.`,
  ];
}

export function navigationSummary(object: DetectedObject): string {
  const direction =
    object.position === "left"
      ? "slightly left"
      : object.position === "right"
        ? "slightly right"
        : "straight ahead";

  return `${object.label} is ${direction}. Move slowly and keep it in view.`;
}
