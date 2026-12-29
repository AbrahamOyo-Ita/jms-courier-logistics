"use client";

import * as React from "react";

export function SignaturePad({ onChange }: { onChange: (image: Blob | null) => void }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  }
  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = point(event);
    ctx.strokeStyle = "#06122E";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawing.current = true;
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = point(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    ref.current?.toBlob(onChange, "image/png");
  }
  function clear() {
    const canvas = ref.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Receiver signature (optional)</p>
        <button type="button" onClick={clear} className="text-sm font-semibold text-blue-700 dark:text-highlight hover:underline">
          Clear
        </button>
      </div>
      <canvas
        ref={ref}
        width={800}
        height={300}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        aria-label="Draw receiver signature"
        className="mt-2 h-32 w-full touch-none rounded-xl border bg-white"
      />
      <p className="mt-1 text-xs text-muted-foreground">Ask the receiver to sign here if they agree.</p>
    </div>
  );
}
