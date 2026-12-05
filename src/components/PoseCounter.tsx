"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  PoseLandmarker,
  DrawingUtils,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import {
  angleAt,
  pickVisibleSide,
  sidePoints,
  RollingAverage,
} from "@/lib/pose/angles";
import { RepCounter } from "@/lib/pose/repCounter";
import { createClient } from "@/lib/supabase/client";
import { CameraIcon } from "@/components/icons";
import DuelStage from "@/components/DuelStage";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const REQUIRED_VISIBILITY = 0.5;

type Phase =
  | "idle"
  | "initializing"
  | "calibration"
  | "countdown"
  | "counting"
  | "finished"
  | "error";

const CAMERA_ON_PHASES: Phase[] = ["initializing", "calibration", "countdown", "counting"];

type CameraPick = {
  stream: MediaStream;
  deviceId: string | null;
  devices: MediaDeviceInfo[];
};

function probeFacingMode(stream: MediaStream): string | undefined {
  const track = stream.getVideoTracks()[0];
  const settings = track?.getSettings();
  if (settings?.facingMode) return settings.facingMode;
  const caps = track?.getCapabilities?.();
  const modes = caps?.facingMode;
  return modes && modes.length > 0 ? modes[0] : undefined;
}

async function openDevice(deviceId: string): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { deviceId: { exact: deviceId }, width: 1280, height: 720 },
    audio: false,
  });
}

async function pickRearCamera(): Promise<CameraPick> {
  // `facingMode` constraints are unreliable on several mobile browsers —
  // they can silently hand back the front camera without ever throwing.
  // So enumerate the actual camera devices, open each candidate briefly,
  // and check what it really reports before committing to it.
  let seed: MediaStream | null = null;
  try {
    seed = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  } catch {
    seed = null;
  }
  seed?.getTracks().forEach((t) => t.stop());

  let devices: MediaDeviceInfo[] = [];
  try {
    devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput"
    );
  } catch {
    devices = [];
  }

  const notFrontLabeled = devices.filter((d) => !/front|user|face/i.test(d.label));
  const probeOrder = notFrontLabeled.length > 0 ? notFrontLabeled : devices;

  for (const device of probeOrder) {
    let stream: MediaStream;
    try {
      stream = await openDevice(device.deviceId);
    } catch {
      continue;
    }
    const facing = probeFacingMode(stream);
    if (facing === "environment" || facing === undefined) {
      return { stream, deviceId: device.deviceId, devices };
    }
    stream.getTracks().forEach((t) => t.stop());
  }

  const byLabel = devices.find((d) => /back|rear|environment/i.test(d.label));
  const fallback = byLabel ?? (devices.length > 1 ? devices[devices.length - 1] : devices[0]);
  if (fallback) {
    try {
      const stream = await openDevice(fallback.deviceId);
      return { stream, deviceId: fallback.deviceId, devices };
    } catch {
      // fall through to the facingMode-based attempts below
    }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { exact: "environment" }, width: 1280, height: 720 },
      audio: false,
    });
    return { stream, deviceId: null, devices };
  } catch {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: 1280, height: 720 },
        audio: false,
      });
      return { stream, deviceId: null, devices };
    } catch {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      return { stream, deviceId: null, devices };
    }
  }
}

export default function PoseCounter({
  regionLabel,
  autoStart = false,
}: {
  regionLabel: string;
  autoStart?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectLoopRef = useRef<() => void>(() => {});
  const repCounterRef = useRef(new RepCounter());
  const elbowSmoothRef = useRef(new RollingAverage(5));
  const bodyLineSmoothRef = useRef(new RollingAverage(5));
  const startTimeRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const autoStartedRef = useRef(false);
  const startFlowRef = useRef<() => void>(() => {});
  const cameraDevicesRef = useRef<MediaDeviceInfo[]>([]);
  const currentDeviceIdRef = useRef<string | null>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [bodyVisible, setBodyVisible] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [reps, setReps] = useState(0);
  const [hint, setHint] = useState("");
  const [elapsedS, setElapsedS] = useState(0);
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      landmarkerRef.current?.close();
      stopCamera();
    };
  }, []);

  async function startFlow() {
    setErrorMessage("");
    setBodyVisible(false);
    setSaveStatus("idle");
    setPhase("initializing");
    try {
      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        if (!mountedRef.current) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
      }

      const pick = await pickRearCamera();
      if (!mountedRef.current) {
        pick.stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = pick.stream;
      cameraDevicesRef.current = pick.devices;
      currentDeviceIdRef.current = pick.deviceId;
      setCanSwitchCamera(pick.devices.length > 1);
      if (videoRef.current) {
        videoRef.current.srcObject = pick.stream;
        await videoRef.current.play();
      }

      setPhase("calibration");
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMessage(
        err instanceof Error ? err.message : "კამერასთან დაკავშირება ვერ მოხერხდა"
      );
      setPhase("error");
    }
  }

  async function switchCamera() {
    const devices = cameraDevicesRef.current;
    if (devices.length < 2) return;
    const currentIndex = devices.findIndex((d) => d.deviceId === currentDeviceIdRef.current);
    const next = devices[(currentIndex + 1 + devices.length) % devices.length];
    try {
      const nextStream = await openDevice(next.deviceId);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = nextStream;
      currentDeviceIdRef.current = next.deviceId;
      if (videoRef.current) {
        videoRef.current.srcObject = nextStream;
        await videoRef.current.play();
      }
    } catch {
      // keep the current camera if switching fails
    }
  }

  useEffect(() => {
    startFlowRef.current = startFlow;
  });

  useEffect(() => {
    if (autoStart && !autoStartedRef.current) {
      autoStartedRef.current = true;
      startFlowRef.current();
    }
  }, [autoStart]);

  const detectLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !canvas || !landmarker || video.videoWidth === 0) {
      rafRef.current = requestAnimationFrame(() => detectLoopRef.current());
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");

    const result = landmarker.detectForVideo(video, performance.now());
    const landmarks: NormalizedLandmark[] | undefined = result.landmarks[0];

    if (ctx) {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (landmarks) {
        const drawer = new DrawingUtils(ctx);
        drawer.drawLandmarks(landmarks, { radius: 3, color: "#e0222c" });
        drawer.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, {
          color: "#f5f4f0",
        });
      }
      ctx.restore();
    }

    if (landmarks) {
      const side = pickVisibleSide(landmarks);
      const { shoulder, elbow, wrist, hip, ankle } = sidePoints(landmarks, side);
      const keyVisibility = Math.min(
        shoulder?.visibility ?? 0,
        elbow?.visibility ?? 0,
        wrist?.visibility ?? 0,
        hip?.visibility ?? 0,
        ankle?.visibility ?? 0
      );
      const visible = keyVisibility >= REQUIRED_VISIBILITY;

      if (phase === "calibration") {
        setBodyVisible(visible);
      } else if (phase === "counting" && visible) {
        const rawElbow = angleAt(shoulder, elbow, wrist);
        const rawBodyLine = angleAt(shoulder, hip, ankle);
        const elbowAngle = elbowSmoothRef.current.push(rawElbow);
        const bodyLineAngle = bodyLineSmoothRef.current.push(rawBodyLine);

        const { reps: newReps, repJustCounted, bodyLineOk } = repCounterRef.current.update(
          elbowAngle,
          bodyLineAngle,
          performance.now()
        );

        if (repJustCounted) setReps(newReps);
        setHint(!bodyLineOk ? "სხეული გაასწორეთ — keep your body straight" : "");
      }
    } else if (phase === "calibration") {
      setBodyVisible(false);
    }

    rafRef.current = requestAnimationFrame(() => detectLoopRef.current());
  }, [phase]);

  useEffect(() => {
    detectLoopRef.current = detectLoop;
  }, [detectLoop]);

  useEffect(() => {
    if (phase === "calibration" || phase === "counting") {
      rafRef.current = requestAnimationFrame(() => detectLoopRef.current());
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    }
  }, [phase]);

  // Countdown 3-2-1 -> counting.
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown === 0) {
      const t = setTimeout(() => {
        repCounterRef.current.reset();
        elbowSmoothRef.current.reset();
        bodyLineSmoothRef.current.reset();
        setReps(0);
        startTimeRef.current = performance.now();
        setPhase("counting");
      }, 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Elapsed timer while counting.
  useEffect(() => {
    if (phase !== "counting") return;
    const t = setInterval(() => {
      setElapsedS(Math.floor((performance.now() - startTimeRef.current) / 1000));
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  function startCountdown() {
    setCountdown(3);
    setPhase("countdown");
  }

  async function finish() {
    stopCamera();
    setPhase("finished");
    setSaveStatus("saving");

    const finishedReps = reps;
    const finishedDuration = Math.max(elapsedS, 5);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("submit_session", {
        p_reps: finishedReps,
        p_duration_s: finishedDuration,
        p_client_meta: { source: "web" },
      });
      setSaveStatus(error ? "error" : "saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function retrySave() {
    setSaveStatus("saving");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("submit_session", {
        p_reps: reps,
        p_duration_s: Math.max(elapsedS, 5),
        p_client_meta: { source: "web" },
      });
      setSaveStatus(error ? "error" : "saved");
    } catch {
      setSaveStatus("error");
    }
  }

  const cameraActive = CAMERA_ON_PHASES.includes(phase);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6">
      {cameraActive && (
        <div className="flex flex-col gap-3">
          <DuelStage active={phase === "counting"} repTrigger={reps} />

          {phase === "counting" && (
            <div className="flex items-center justify-center gap-6 rounded-2xl border border-border bg-surface px-4 py-3">
              <div className="text-center">
                <div className="text-4xl font-bold leading-none text-accent">{reps}</div>
                <div className="text-xs text-muted">გამოდუხება / reps</div>
              </div>
              <div className="h-8 w-px bg-border" />
              <div className="text-center">
                <div className="text-4xl font-bold leading-none">{elapsedS}</div>
                <div className="text-xs text-muted">წმ / seconds</div>
              </div>
            </div>
          )}

          {hint && phase === "counting" && (
            <div className="mx-auto rounded-full bg-gold/90 px-3 py-1 text-sm font-medium text-black">
              {hint}
            </div>
          )}

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
            <video
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-cover"
              playsInline
              muted
            />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />

            <div className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm">
              შენი კამერა · მხოლოდ შენს ტელეფონზე / Your camera · stays on your phone
            </div>

            {canSwitchCamera && (phase === "calibration" || phase === "counting") && (
              <button
                onClick={switchCamera}
                aria-label="Switch camera"
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition active:scale-90"
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5" aria-hidden>
                  <path
                    d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 12a3 3 0 1 1 6 0 3 3 0 0 1-6 0Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M14 4.5l1.5 1.5-1.5 1.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}

            {phase === "initializing" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              </div>
            )}

            {phase === "countdown" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <span className="text-5xl font-bold text-white">
                  {countdown === 0 ? "GO!" : countdown}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === "idle" && (
        <div className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface-raised px-6 py-10 text-center">
          <p className="text-sm text-muted">{regionLabel}</p>
          <button
            onClick={startFlow}
            aria-label="Start workout"
            className="group flex h-24 w-24 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/30 transition active:scale-95"
          >
            <CameraIcon className="h-10 w-10" />
          </button>
          <div>
            <p className="font-semibold">დააჭირეთ კამერის ჩასართველად</p>
            <p className="text-sm text-muted">Tap to turn on your camera and start a set</p>
          </div>
        </div>
      )}

      {phase === "initializing" && (
        <p className="text-center text-sm text-muted">
          იტვირთება კამერა და მოდელი... / Loading camera & model...
        </p>
      )}

      {phase === "error" && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 px-6 py-6 text-center">
          <p className="text-sm text-accent">{errorMessage || "Something went wrong."}</p>
          <button
            onClick={startFlow}
            className="rounded-lg bg-accent px-4 py-2 font-semibold text-accent-foreground transition hover:bg-accent-hover"
          >
            სცადე ისევ / Try again
          </button>
        </div>
      )}

      {phase === "calibration" && (
        <div className="flex flex-col gap-3 text-center">
          <p className="text-sm">
            დადგით ტელეფონი იატაკზე, გვერდულად, რომ მთლიანი სხეული ჩანდეს.
            <br />
            <span className="text-muted">
              Place your phone on the floor, side-on, so your whole body is in frame.
            </span>
          </p>
          <p className={bodyVisible ? "font-semibold text-emerald-400" : "font-semibold text-gold"}>
            {bodyVisible ? "მზადაა! / Looking good!" : "სხეული ბოლომდე არ ჩანს / Move into frame"}
          </p>
          <button
            onClick={startCountdown}
            disabled={!bodyVisible}
            className="rounded-lg bg-accent px-4 py-2.5 font-semibold text-accent-foreground transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted"
          >
            დაწყება / Start
          </button>
        </div>
      )}

      {phase === "counting" && (
        <button
          onClick={finish}
          className="rounded-lg border border-border bg-surface-raised px-4 py-2.5 font-semibold transition hover:bg-surface"
        >
          დასრულება / Finish
        </button>
      )}

      {phase === "finished" && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface-raised px-6 py-8 text-center">
          <p className="text-5xl font-bold text-accent">+{reps}</p>
          <div>
            <p className="font-semibold">გამოდუხება {regionLabel}-სთვის!</p>
            <p className="text-sm text-muted">
              push-ups for {regionLabel} · {elapsedS}s
            </p>
          </div>

          {saveStatus === "saving" && (
            <p className="text-xs text-muted">ინახება... / Saving...</p>
          )}
          {saveStatus === "saved" && (
            <p className="text-xs font-medium text-emerald-400">
              ✓ დაემატა ლიდერბორდზე / Added to the leaderboard
            </p>
          )}
          {saveStatus === "error" && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs text-accent">ვერ შეინახა / Couldn&apos;t save</p>
              <button
                onClick={retrySave}
                className="rounded-md border border-border px-3 py-1 text-xs font-medium transition hover:bg-surface"
              >
                სცადე ისევ / Retry
              </button>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={startFlow}
              className="rounded-lg bg-accent px-5 py-2.5 font-semibold text-accent-foreground transition hover:bg-accent-hover"
            >
              თავიდან / Again
            </button>
            <a
              href="/leaderboard"
              className="rounded-lg border border-border px-5 py-2.5 font-semibold transition hover:bg-surface"
            >
              ლიდერბორდი / Leaderboard
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
