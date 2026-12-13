"use client";

import * as React from "react";
import { Camera, RefreshCcw, SwitchCamera, Upload } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  CAMERA_ERROR_MESSAGES,
  CameraAccessError,
  captureFrame,
  openCamera,
  stopStream,
  type CameraError,
  type CameraFacing,
} from "@/lib/media/camera";
import { compressImage } from "@/lib/media/compress-image";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";

type CameraCaptureProps = {
  /** Called with the compressed photo once the user confirms it. */
  onCapture: (photo: Blob) => void;
  facing?: CameraFacing;
  /** Guide overlay: rectangle for ID cards, oval for selfies, none for parcels. */
  guide?: "id-card" | "selfie" | "none";
  label?: string;
  className?: string;
};

/**
 * Live camera capture for proof-of-delivery photos and KYC (ID, selfie).
 * Falls back to the native file picker with `capture`, which opens the camera app
 * on iOS and Android when live preview is unavailable or blocked.
 */
function CameraCapture({
  onCapture,
  facing: initialFacing = "environment",
  guide = "none",
  label = "Take photo",
  className,
}: CameraCaptureProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [facing, setFacing] = React.useState<CameraFacing>(initialFacing);
  const [status, setStatus] = React.useState<"idle" | "starting" | "live" | "review" | "error">("idle");
  const [error, setError] = React.useState<CameraError | null>(null);
  const [preview, setPreview] = React.useState<{ url: string; blob: Blob } | null>(null);

  const stop = React.useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
  }, []);

  const start = React.useCallback(
    async (which: CameraFacing) => {
      stop();
      setStatus("starting");
      setError(null);
      try {
        const stream = await openCamera(which);
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus("live");
      } catch (e) {
        setError(e instanceof CameraAccessError ? e.kind : "unknown");
        setStatus("error");
      }
    },
    [stop],
  );

  React.useEffect(() => stop, [stop]);
  React.useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );

  const shoot = async () => {
    if (!videoRef.current) return;
    const raw = await captureFrame(videoRef.current);
    const blob = await compressImage(raw, { skipBelowBytes: 0 });
    stop();
    setPreview({ url: URL.createObjectURL(blob), blob });
    setStatus("review");
  };

  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    const blob = await compressImage(file);
    setPreview({ url: URL.createObjectURL(blob), blob });
    setStatus("review");
  };

  return (
    <div className={cn("flex flex-col gap-3", className)} data-slot="camera-capture">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-navy-950 text-white">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Camera preview"
          className={cn(
            "absolute inset-0 size-full object-cover",
            status !== "live" && "invisible",
            facing === "user" && "-scale-x-100",
          )}
        />
        {status === "live" && guide !== "none" ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div
              className={cn(
                "border-2 border-white/80 shadow-[0_0_0_9999px_rgb(6_18_46/0.45)]",
                guide === "id-card" ? "aspect-[1.586] w-4/5 rounded-xl" : "aspect-[3/4] w-1/2 rounded-[50%]",
              )}
            />
          </div>
        ) : null}
        {status === "review" && preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img src={preview.url} alt="Captured photo preview" className="absolute inset-0 size-full object-cover" />
        ) : null}
        {status === "idle" || status === "starting" ? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <Camera className="size-8 text-white/70" aria-hidden />
              <Button variant="white" onClick={() => start(facing)} loading={status === "starting"}>
                Open camera
              </Button>
            </div>
          </div>
        ) : null}
        {status === "error" && error ? (
          <div role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/90">
            {CAMERA_ERROR_MESSAGES[error]}
          </div>
        ) : null}
        {status === "live" ? (
          <IconButton
            label="Switch camera"
            variant="glass"
            size="sm"
            className="absolute top-3 right-3"
            onClick={() => {
              const next = facing === "user" ? "environment" : "user";
              setFacing(next);
              void start(next);
            }}
          >
            <SwitchCamera />
          </IconButton>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {status === "live" ? (
          <Button onClick={shoot} className="flex-1">
            <Camera aria-hidden /> {label}
          </Button>
        ) : null}
        {status === "review" && preview ? (
          <>
            <Button variant="outline" onClick={() => start(facing)} className="flex-1">
              <RefreshCcw aria-hidden /> Retake
            </Button>
            <Button onClick={() => onCapture(preview.blob)} className="flex-1">
              Use photo
            </Button>
          </>
        ) : null}
        {status !== "live" && status !== "review" ? (
          <Button variant="outline" onClick={() => fileRef.current?.click()} className="flex-1">
            <Upload aria-hidden /> Upload a photo
          </Button>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture={facing}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void fromFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}

export { CameraCapture };
