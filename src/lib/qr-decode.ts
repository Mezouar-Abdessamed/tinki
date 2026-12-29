import {
  buildQrDecodeCacheKey,
  getQrDecodeDimensions,
  QR_DECODE_PASSES,
  setBoundedCacheEntry,
} from "@/lib/qr-decode-logic";
import { renderQrSvgImage, type QrAvatar } from "@/lib/qr-render";
import type { QrSettings } from "@/lib/qr-settings";

/**
 * Scans the QR image the app actually renders (colours, shapes, profile
 * picture and centre logo included) and checks it still decodes back to the
 * profile link. This is the authoritative readability test — the rule-based
 * checks in `qr-validation` explain *why* something fails.
 */
export type QrDecodeResult = "match" | "mismatch" | "undecodable" | "unavailable";

export interface DecodeRenderedQrOptions {
  signal?: AbortSignal;
}

interface WorkerDecodeResponse {
  id: number;
  data: string | null;
}

const resultCache = new Map<string, QrDecodeResult>();
let decodeWorker: Worker | null = null;
let workerUnavailable = false;
let nextWorkerRequestId = 1;
const pendingWorkerRequests = new Map<
  number,
  { resolve: (data: string | null) => void; reject: (err: unknown) => void }
>();

function rejectAllPending(error: unknown) {
  for (const [, entry] of pendingWorkerRequests) {
    entry.reject(error);
  }
  pendingWorkerRequests.clear();
}

function getDecodeWorker(): Worker | null {
  if (workerUnavailable || typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  if (decodeWorker) return decodeWorker;

  try {
    const worker = new Worker(new URL("./qr-decode.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("message", (event: MessageEvent<WorkerDecodeResponse>) => {
      const pending = pendingWorkerRequests.get(event.data.id);
      if (!pending) return;
      pendingWorkerRequests.delete(event.data.id);
      pending.resolve(event.data.data);
    });
    worker.addEventListener("error", (event) => {
      workerUnavailable = true;
      decodeWorker = null;
      rejectAllPending(event.error ?? new Error("QR decode worker failed"));
      worker.terminate();
    });
    decodeWorker = worker;
    return worker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

async function scanPixels(pixels: ImageData, signal?: AbortSignal): Promise<string | null> {
  if (signal?.aborted) return null;

  const worker = getDecodeWorker();
  if (worker) {
    try {
      return await new Promise<string | null>((resolve, reject) => {
        const id = nextWorkerRequestId++;
        const onAbort = () => {
          pendingWorkerRequests.delete(id);
          resolve(null);
        };
        if (signal) {
          signal.addEventListener("abort", onAbort, { once: true });
        }
        pendingWorkerRequests.set(id, {
          resolve: (data) => {
            if (signal) signal.removeEventListener("abort", onAbort);
            resolve(data);
          },
          reject: (err) => {
            if (signal) signal.removeEventListener("abort", onAbort);
            reject(err);
          },
        });
        const buffer = pixels.data.buffer;
        worker.postMessage({ id, buffer, width: pixels.width, height: pixels.height }, [buffer]);
      });
    } catch {
      // Fall through to lazy main-thread decode if the worker crashed or is blocked.
    }
  }

  if (signal?.aborted) return null;
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  if (signal?.aborted) return null;
  const { default: jsQR } = await import("jsqr");
  const decoded = jsQR(pixels.data, pixels.width, pixels.height, {
    inversionAttempts: "attemptBoth",
  });
  return decoded ? decoded.data : null;
}

function renderPassPixels(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  width: number,
  height: number,
  blur: number,
  background: string,
): ImageData | null {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.filter = "none";
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  if (blur > 0) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(image, 0, 0, width, height);
  ctx.filter = "none";
  return ctx.getImageData(0, 0, width, height);
}

/** Clears the in-memory QR decode result cache (used by tests). */
export function clearQrDecodeCache(): void {
  resultCache.clear();
}

export async function decodeRenderedQr(
  value: string,
  settings: QrSettings,
  avatar?: QrAvatar,
  options?: DecodeRenderedQrOptions,
): Promise<QrDecodeResult> {
  if (typeof document === "undefined") return "unavailable";
  const signal = options?.signal;
  if (signal?.aborted) return "unavailable";

  const cacheKey = buildQrDecodeCacheKey(value, settings, avatar);
  const cached = resultCache.get(cacheKey);
  if (cached) {
    setBoundedCacheEntry(resultCache, cacheKey, cached);
    return cached;
  }

  try {
    let sawWrongPayload = false;
    const canvas = document.createElement("canvas");
    const rendered = new Map<number, { image: HTMLImageElement; width: number; height: number }>();

    for (const pass of QR_DECODE_PASSES) {
      if (signal?.aborted) return "unavailable";
      let entry = rendered.get(pass.size);
      if (!entry) {
        const svgResult = await renderQrSvgImage(value, settings, pass.size, avatar);
        if (signal?.aborted) return "unavailable";
        const dims = getQrDecodeDimensions(
          pass.size,
          svgResult.image.naturalWidth,
          svgResult.image.naturalHeight,
        );
        entry = { image: svgResult.image, width: dims.width, height: dims.height };
        rendered.set(pass.size, entry);
      }

      const pixels = renderPassPixels(
        canvas,
        entry.image,
        entry.width,
        entry.height,
        pass.blur,
        settings.backgroundColor,
      );
      if (!pixels) continue;

      const decodedData = await scanPixels(pixels, signal);
      if (signal?.aborted) return "unavailable";
      if (decodedData === null) continue;
      if (decodedData === value) {
        setBoundedCacheEntry(resultCache, cacheKey, "match");
        return "match";
      }
      sawWrongPayload = true;
    }

    const finalResult: QrDecodeResult = sawWrongPayload ? "mismatch" : "undecodable";
    setBoundedCacheEntry(resultCache, cacheKey, finalResult);
    return finalResult;
  } catch {
    return "unavailable";
  }
}
