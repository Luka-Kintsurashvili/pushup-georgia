// Downloads the pose model (about 9 MB, once) and starts it.
//
// Players used to look at a black box until all of it had arrived, 8 s on good 4G
// and 18 s on weak, and many left. So it now loads while the camera opens, reports
// progress, and the map page already starts the download.

import type { PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

// Sizes after unpacking, only for the progress bar. `share` is each file's part of the real download.
const WASM = { bytes: 14_936_533, share: 0.37 };
const MODEL = { bytes: 5_777_746, share: 0.63 };

async function download(url: string, expectedBytes: number, onProgress: (done: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(1, received / expectedBytes));
  }
  const all = new Uint8Array(received);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}

/** `onProgress` gets 0–1 while downloading. */
export async function loadPoseLandmarker(onProgress: (done: number) => void): Promise<PoseLandmarker> {
  let wasmDone = 0;
  let modelDone = 0;
  const report = () => onProgress(wasmDone * WASM.share + modelDone * MODEL.share);

  const [{ FilesetResolver, PoseLandmarker }, wasm, model] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    download(`${WASM_BASE}/vision_wasm_internal.wasm`, WASM.bytes, (d) => {
      wasmDone = d;
      report();
    }),
    download(MODEL_URL, MODEL.bytes, (d) => {
      modelDone = d;
      report();
    }),
  ]);

  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
  try {
    return await PoseLandmarker.createFromOptions(
      { ...fileset, wasmBinaryPath: wasmUrl },
      { baseOptions: { modelAssetBuffer: model, delegate: "GPU" }, runningMode: "VIDEO", numPoses: 1 }
    );
  } finally {
    URL.revokeObjectURL(wasmUrl);
  }
}

/** Put the files in the browser's cache ahead of the battle. Does nothing if the phone is saving data. */
export function prefetchPoseModel() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return;
  for (const url of [`${WASM_BASE}/vision_wasm_internal.wasm`, `${WASM_BASE}/vision_wasm_internal.js`, MODEL_URL]) {
    // The file only lands in the cache if it's read to the end.
    fetch(url, { priority: "low" })
      .then((res) => res.arrayBuffer())
      .catch(() => {});
  }
}
