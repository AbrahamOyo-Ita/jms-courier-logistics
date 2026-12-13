/**
 * Camera helpers shared by CameraCapture (POD, KYC) and Scanner.
 * getUserMedia needs a secure context (HTTPS or localhost) and a user gesture on iOS.
 */

export type CameraFacing = "environment" | "user";

export type CameraError = "unsupported" | "denied" | "not-found" | "in-use" | "unknown";

export function cameraSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export async function openCamera(facing: CameraFacing): Promise<MediaStream> {
  if (!cameraSupported()) throw new CameraAccessError("unsupported");
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
  } catch (err) {
    throw new CameraAccessError(classifyCameraError(err));
  }
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => t.stop());
}

export function classifyCameraError(err: unknown): CameraError {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "not-found";
    case "NotReadableError":
    case "AbortError":
      return "in-use";
    default:
      return "unknown";
  }
}

export class CameraAccessError extends Error {
  constructor(public readonly kind: CameraError) {
    super(kind);
    this.name = "CameraAccessError";
  }
}

export const CAMERA_ERROR_MESSAGES: Record<CameraError, string> = {
  unsupported: "This browser cannot open the camera. You can upload a photo instead.",
  denied: "Camera access was blocked. Allow camera access in your browser settings, or upload a photo instead.",
  "not-found": "No camera was found on this device. You can upload a photo instead.",
  "in-use": "The camera is being used by another app. Close it and try again.",
  unknown: "The camera could not start. Try again or upload a photo instead.",
};

/** Grab the current video frame as a JPEG blob. */
export async function captureFrame(video: HTMLVideoElement, quality = 0.9): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(video, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Capture failed");
  return blob;
}
