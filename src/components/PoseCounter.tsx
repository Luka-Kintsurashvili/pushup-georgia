"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  PoseLandmarker,
  DrawingUtils,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import { upperBodyReading, RollingAverage } from "@/lib/pose/angles";
import { RepCounter, UP_THRESHOLD_DEG, DOWN_THRESHOLD_DEG } from "@/lib/pose/repCounter";
import { createClient } from "@/lib/supabase/client";
import { CameraIcon } from "@/components/icons";
import DuelStage, { type FighterState } from "@/components/DuelStage";
import { BOT_DIFFICULTIES, type BotDifficulty } from "@/lib/bot";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

// Fixed battle length: short and the same for everyone, so doing real
// push-ups is just faster and more comfortable than trying to game the
// detector for the full stretch of a longer set.
const BATTLE_DURATION_S = 30;

type Phase =
  | "idle"
  | "initializing"
  | "calibration"
  | "countdown"
  | "counting"
  | "finished"
  | "error";

const CAMERA_ON_PHASES: Phase[] = ["initializing", "calibration", "countdown", "counting"];

async function getFrontCameraStream(): Promise<MediaStream> {
  // Front-facing only: simple and reliably honored across browsers,
  // unlike "environment" which some mobile browsers silently ignore.
  // No forced resolution, so the device picks its natural, wider frame
  // instead of a cropped 16:9 that reads as "zoomed in".
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "user" }, width: { ideal: 1280 } },
      audio: false,
    });
  } catch {
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  }
}

export default function PoseCounter({
  regionLabel,
  autoStart = false,
  botDifficulty = null,
}: {
  regionLabel: string;
  autoStart?: boolean;
  botDifficulty?: BotDifficulty | null;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectLoopRef = useRef<() => void>(() => {});
  const repCounterRef = useRef(new RepCounter());
  const elbowSmoothRef = useRef(new RollingAverage(3));
  const startTimeRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const autoStartedRef = useRef(false);
  const startFlowRef = useRef<() => void>(() => {});
  const postureOkRef = useRef(false);
  const finishingRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [bodyVisible, setBodyVisible] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [reps, setReps] = useState(0);
  const [botReps, setBotReps] = useState(0);
  const [hint, setHint] = useState("");
  const [elapsedS, setElapsedS] = useState(0);
  const [debugAngle, setDebugAngle] = useState<number | null>(null);
  const [depth, setDepth] = useState(0);
  const [playerState, setPlayerState] = useState<FighterState>("idle");
  const [reportStatus, setReportStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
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

      const stream = await getFrontCameraStream();
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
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
      const { elbowAngleDeg, armsVisible, inPushUpPosture, noseY, scale } = upperBodyReading(landmarks);

      if (phase === "calibration") {
        setBodyVisible(armsVisible);
      } else if (phase === "counting") {
        postureOkRef.current = armsVisible && inPushUpPosture;
        if (armsVisible && inPushUpPosture) {
          const elbowAngle = elbowSmoothRef.current.push(elbowAngleDeg);
          setDebugAngle(elbowAngle);
          const depthRatio = (UP_THRESHOLD_DEG - elbowAngle) / (UP_THRESHOLD_DEG - DOWN_THRESHOLD_DEG);
          const clampedDepth = Math.min(1, Math.max(0, depthRatio));
          setDepth(clampedDepth);
          setPlayerState(clampedDepth > 0.5 ? "pushing" : "resting");
          const { reps: newReps, repJustCounted } = repCounterRef.current.update(
            elbowAngle,
            performance.now(),
            noseY,
            scale
          );
          if (repJustCounted) setReps(newReps);
          setHint("");
        } else if (!armsVisible) {
          setDebugAngle(null);
          setDepth(0);
          setPlayerState("idle");
          setHint("ვერ ვხედავ მკლავებს — move into frame / can't see your arms");
        } else {
          setDebugAngle(null);
          setDepth(0);
          setPlayerState("idle");
          setHint("დადექით push-up პოზაში / get into push-up position to count");
        }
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
        setReps(0);
        setBotReps(0);
        setDepth(0);
        setElapsedS(0);
        setPlayerState("idle");
        setReportStatus("idle");
        finishingRef.current = false;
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

  // Fixed-length battles: once the clock runs out, end the set automatically.
  useEffect(() => {
    if (phase === "counting" && elapsedS >= BATTLE_DURATION_S) {
      finish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, elapsedS]);

  // Bot opponent: ticks off its own reps at a pace set by difficulty, with
  // some jitter so it doesn't feel mechanical.
  useEffect(() => {
    if (phase !== "counting" || !botDifficulty) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const avgIntervalMs = 60000 / BOT_DIFFICULTIES[botDifficulty].repsPerMinute;
    function tick() {
      if (cancelled) return;
      setBotReps((r) => r + 1);
      const jitter = 0.7 + Math.random() * 0.6;
      timer = setTimeout(tick, avgIntervalMs * jitter);
    }
    timer = setTimeout(tick, avgIntervalMs * (0.7 + Math.random() * 0.6));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [phase, botDifficulty]);

  function startCountdown() {
    setCountdown(3);
    setPhase("countdown");
  }

  async function finish() {
    if (finishingRef.current) return;
    finishingRef.current = true;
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

  async function reportIssue() {
    setReportStatus("sending");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("report_rep_issue", {
        p_reps: reps,
        p_elapsed_s: elapsedS,
        p_elbow_angle_deg: debugAngle,
        p_depth: depth,
        p_in_push_up_posture: postureOkRef.current,
        p_bot_difficulty: botDifficulty,
      });
      setReportStatus(error ? "error" : "sent");
    } catch {
      setReportStatus("error");
    }
    setTimeout(() => setReportStatus("idle"), 2000);
  }

  const cameraActive = CAMERA_ON_PHASES.includes(phase);

  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 overflow-hidden px-4 py-3">
      {cameraActive && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="relative min-h-0 flex-1">
            <DuelStage
              active={phase === "counting"}
              pushTrigger={botDifficulty ? botReps : undefined}
              opponentLabel={
                botDifficulty
                  ? { ka: `ბოტი · ${BOT_DIFFICULTIES[botDifficulty].ka}`, en: `Bot · ${BOT_DIFFICULTIES[botDifficulty].en}` }
                  : undefined
              }
              opponentReps={botDifficulty ? botReps : undefined}
              playerState={playerState}
              playerReps={reps}
            />

            {phase === "counting" && (
              <div className="absolute right-3 top-3 h-32 w-6 overflow-hidden rounded-full border border-white/15 bg-black/40 shadow-lg">
                <div
                  className="absolute bottom-0 left-0 w-full rounded-full bg-gradient-to-t from-accent to-gold transition-[height] duration-150 ease-out"
                  style={{ height: `${Math.round(depth * 100)}%` }}
                />
              </div>
            )}

            {/* Small camera PiP — just enough to confirm you're in frame for counting. */}
            <div className="absolute bottom-3 right-3 h-28 w-20 overflow-hidden rounded-lg border border-white/15 bg-black shadow-xl">
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ transform: "scaleX(-1)" }}
                playsInline
                muted
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ transform: "scaleX(-1)" }}
              />
              {phase === "counting" && debugAngle !== null && (
                <div className="absolute bottom-0.5 left-0.5 rounded bg-black/60 px-1 text-[8px] font-mono text-white/80">
                  {Math.round(debugAngle)}°
                </div>
              )}
            </div>

            {phase === "initializing" && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/60">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              </div>
            )}

            {phase === "countdown" && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
                <span className="text-6xl font-bold text-white">
                  {countdown === 0 ? "GO!" : countdown}
                </span>
              </div>
            )}

            {hint && phase === "counting" && (
              <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-gold/90 px-3 py-1 text-xs font-medium text-black">
                {hint}
              </div>
            )}

            {phase === "counting" && (
              <button
                onClick={reportIssue}
                disabled={reportStatus === "sending"}
                className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white/80 transition active:scale-95"
              >
                {reportStatus === "sent"
                  ? "✓ გაგზავნილია / Reported"
                  : reportStatus === "error"
                    ? "ვერ გაიგზავნა / Failed"
                    : "⚑ რეპორტი / Report issue"}
              </button>
            )}
          </div>

          {phase === "counting" && (
            <div className="flex shrink-0 items-center justify-center gap-4 rounded-xl border border-border bg-surface px-3 py-2">
              <div className="text-center">
                <div className="text-3xl font-bold leading-none text-accent">{reps}</div>
                <div className="text-[10px] text-muted">გამოდუხება / reps</div>
              </div>
              <div className="h-7 w-px bg-border" />
              <div className="text-center">
                <div className="text-3xl font-bold leading-none">
                  {Math.max(0, BATTLE_DURATION_S - elapsedS)}
                </div>
                <div className="text-[10px] text-muted">წმ დარჩა / sec left</div>
              </div>
              {botDifficulty && (
                <>
                  <div className="h-7 w-px bg-border" />
                  <div className="text-center">
                    <div className="text-3xl font-bold leading-none text-gold">{botReps}</div>
                    <div className="text-[10px] text-muted">ბოტი / bot</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {phase === "idle" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 rounded-2xl border border-border bg-surface-raised px-6 py-8 text-center">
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
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 px-6 py-6 text-center">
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
            დააყენეთ ტელეფონი ისე, რომ მხრები და მკლავები ჩანდეს.
            <br />
            <span className="text-muted">
              Prop your phone up so your shoulders and arms are in frame.
            </span>
          </p>
          <p className={bodyVisible ? "font-semibold text-emerald-400" : "font-semibold text-gold"}>
            {bodyVisible ? "მზადაა! / Looking good!" : "მკლავები ჯერ არ ჩანს / Still adjusting view"}
          </p>
          <button
            onClick={startCountdown}
            className="rounded-lg bg-accent px-4 py-2.5 font-semibold text-accent-foreground transition hover:bg-accent-hover"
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
        <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface-raised px-6 py-5 text-center">
          <p className="text-5xl font-bold text-accent">+{reps}</p>
          <div>
            <p className="font-semibold">გამოდუხება {regionLabel}-სთვის!</p>
            <p className="text-sm text-muted">
              push-ups for {regionLabel} · {elapsedS}s
            </p>
          </div>

          {botDifficulty && (
            <p className={reps > botReps ? "font-semibold text-emerald-400" : "font-semibold text-gold"}>
              {reps > botReps
                ? `მოიგე ბოტთან! ${reps} : ${botReps} / You beat the bot!`
                : reps === botReps
                  ? `ფრთხილად! ${reps} : ${botReps} / It's a tie!`
                  : `ბოტმა მოიგო ${reps} : ${botReps} / The bot won this time`}
            </p>
          )}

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
