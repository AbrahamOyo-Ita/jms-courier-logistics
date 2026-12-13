"use client";

import * as React from "react";
import { ScanLine, Zap } from "lucide-react";

import { cn } from "@/lib/utils";
import { CAMERA_ERROR_MESSAGES, CameraAccessError, openCamera, stopStream, type CameraError } from "@/lib/media/camera";
import { startScanning, type ScanControls, type ScanFormat, type ScanResult } from "@/lib/media/scanner";
import { Button } from "@/components/ui/button";

type ScannerProps = {
  onScan: (result: ScanResult) => void;
  formats?: ScanFormat[];
  /** Keep scanning after a hit (batch scanning at the hub counter). */
  continuous?: boolean;
  /** Short hint under the viewfinder. */
  hint?: string;
  className?: string;
};

/** Camera QR / Code 128 scanner. Vibrates on a successful read where supported. */
function Scanner({
  onScan,
  formats,
  continuous = false,
  hint = "Point the camera at the QR code or barcode on the label.",
  className,
}: ScannerProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const controlsRef = React.useRef<ScanControls | null>(null);
  const [status, setStatus] = React.useState<"idle" | "starting" | "scanning" | "error">("idle");
  const [engine, setEngine] = React.useState<ScanControls["engine"] | null>(null);
  const [error, setError] = React.useState<CameraError | null>(null);
  const [lastHit, setLastHit] = React.useState<string | null>(null);
  const onScanRef = React.useRef(onScan);
  onScanRef.current = onScan;

  const stop = React.useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    stopStream(streamRef.current);
    streamRef.current = null;
  }, []);

  const start = async () => {
    stop();
    setStatus("starting");
    setError(null);
    try {
      const stream = await openCamera("environment");
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      const controls = await startScanning(
        video,
        stream,
        (r) => {
          navigator.vibrate?.(60);
          setLastHit(r.text);
          onScanRef.current(r);
          if (!continuous) {
            stop();
            setStatus("idle");
          }
        },
        { formats },
      );
      controlsRef.current = controls;
      setEngine(controls.engine);
      setStatus("scanning");
    } catch (e) {
      stop();
      setError(e instanceof CameraAccessError ? e.kind : "unknown");
      setStatus("error");
    }
  };

  React.useEffect(() => stop, [stop]);

  return (
    <div className={cn("flex flex-col gap-3", className)} data-slot="scanner">
      <div className="relative aspect-square max-h-[60svh] overflow-hidden rounded-2xl bg-navy-950 sm:aspect-[4/3]">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Scanner camera preview"
          className={cn("absolute inset-0 size-full object-cover", status !== "scanning" && "invisible")}
        />
        {status === "scanning" ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="relative aspect-square w-3/5 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgb(6_18_46/0.5)]">
              <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse rounded-full bg-gold-400" />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            {status === "error" && error ? (
              <p role="alert" className="text-sm text-white/90">
                {CAMERA_ERROR_MESSAGES[error]}
              </p>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <ScanLine className="size-9 text-white/70" aria-hidden />
                <Button variant="white" onClick={start} loading={status === "starting"}>
                  Start scanning
                </Button>
              </div>
            )}
          </div>
        )}
        {engine === "native" && status === "scanning" ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] text-white">
            <Zap className="size-3" aria-hidden /> Fast scan
          </span>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{hint}</p>
      <p
        aria-live="assertive"
        className={cn("rounded-xl bg-accent px-3 py-2 font-mono text-sm text-accent-foreground", !lastHit && "sr-only")}
      >
        {lastHit ? `Scanned: ${lastHit}` : ""}
      </p>
      {status === "scanning" ? (
        <Button
          variant="outline"
          onClick={() => {
            stop();
            setStatus("idle");
          }}
        >
          Stop camera
        </Button>
      ) : null}
    </div>
  );
}

export { Scanner };
