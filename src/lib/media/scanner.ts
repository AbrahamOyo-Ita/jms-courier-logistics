/**
 * QR / barcode scanning (A2).
 *
 * Platform note: Safari (iOS and macOS) has no BarcodeDetector API, so @zxing/browser
 * is the scanner everywhere. Where BarcodeDetector exists (Chrome on Android, ChromeOS,
 * macOS), it is used as a faster native path.
 */

export type ScanFormat = "qr_code" | "code_128";
export type ScanResult = { text: string; format: string };
export type ScanControls = { stop: () => void; engine: "native" | "zxing" };

type NativeDetector = {
  detect(source: CanvasImageSource): Promise<{ rawValue: string; format: string }[]>;
};
type NativeDetectorCtor = {
  new (opts: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
};

function nativeCtor(): NativeDetectorCtor | null {
  const ctor = (globalThis as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
  return ctor ?? null;
}

async function nativeSupports(formats: ScanFormat[]): Promise<boolean> {
  const ctor = nativeCtor();
  if (!ctor) return false;
  try {
    const supported = await ctor.getSupportedFormats();
    return formats.every((f) => supported.includes(f));
  } catch {
    return false;
  }
}

/**
 * Starts decoding frames from `video` (which must already be playing `stream`).
 * `onResult` fires once per distinct code; identical repeats within `dedupeMs` are ignored.
 */
export async function startScanning(
  video: HTMLVideoElement,
  stream: MediaStream,
  onResult: (r: ScanResult) => void,
  opts: { formats?: ScanFormat[]; dedupeMs?: number; intervalMs?: number } = {},
): Promise<ScanControls> {
  const { formats = ["qr_code", "code_128"], dedupeMs = 2500, intervalMs = 180 } = opts;
  let last = { text: "", at: 0 };
  const emit = (r: ScanResult) => {
    const now = Date.now();
    if (r.text === last.text && now - last.at < dedupeMs) return;
    last = { text: r.text, at: now };
    onResult(r);
  };

  if (await nativeSupports(formats)) {
    const detector = new (nativeCtor()!)({ formats });
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (stopped) return;
      if (video.readyState >= 2) {
        try {
          const codes = await detector.detect(video);
          if (codes[0]) emit({ text: codes[0].rawValue, format: codes[0].format });
        } catch {
          /* transient decode errors are expected between frames */
        }
      }
      timer = setTimeout(tick, intervalMs);
    };
    void tick();
    return {
      engine: "native",
      stop: () => {
        stopped = true;
        if (timer) clearTimeout(timer);
      },
    };
  }

  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map();
  hints.set(
    DecodeHintType.POSSIBLE_FORMATS,
    formats.map((f) => (f === "qr_code" ? BarcodeFormat.QR_CODE : BarcodeFormat.CODE_128)),
  );
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: intervalMs });
  const controls = await reader.decodeFromStream(stream, video, (result) => {
    if (result) emit({ text: result.getText(), format: BarcodeFormat[result.getBarcodeFormat()] ?? "unknown" });
  });
  return { engine: "zxing", stop: () => controls.stop() };
}
