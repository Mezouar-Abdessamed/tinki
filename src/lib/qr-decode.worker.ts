import jsQR from "jsqr";

interface DecodeRequest {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
}

interface DecodeResponse {
  id: number;
  data: string | null;
}

self.addEventListener("message", (event: MessageEvent<DecodeRequest>) => {
  const { id, buffer, width, height } = event.data;
  const pixels = new Uint8ClampedArray(buffer);
  const decoded = jsQR(pixels, width, height, { inversionAttempts: "attemptBoth" });
  const response: DecodeResponse = { id, data: decoded ? decoded.data : null };
  self.postMessage(response);
});
