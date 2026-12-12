"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PoseLandmarker, DrawingUtils, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { upperBodyReading, RollingAverage } from "@/lib/pose/angles";
import { RepCounter } from "@/lib/pose/repCounter";
import { BattleStats } from "@/lib/pose/battleStats";
import { BODY_GAP_MS, feetInPicture, LegCheck, readBody, type BodyProblem, type BodyVerdict } from "@/lib/pose/bodyCheck";
import { DepthCounter, TARGET_DEPTH } from "@/lib/pose/depthCounter";
import { loadPoseLandmarker } from "@/lib/pose/poseModel";
import { createClient } from "@/lib/supabase/client";
import { BoltIcon, CameraIcon, PhoneStandIcon, TimerIcon } from "@/components/icons";
import OpponentStage from "@/components/DuelStage";
import { BEGINNER, BOT_LOOKS, lookColor } from "@/lib/look";
import DepthMeter from "@/components/DepthMeter";
import OpenInBrowser from "@/components/OpenInBrowser";
import { PhoneGuide, phoneGuideSeen, SetupLights } from "@/components/PhoneSetup";
import { usePhoneTilt } from "@/components/usePhoneTilt";
import { isInAppBrowser } from "@/lib/inAppBrowser";
import { BOT_DIFFICULTIES, type BotDifficulty } from "@/lib/bot";
import { finishBattle, startBattle, type DayLimit, type SaveResult } from "@/lib/battle";
import { useMatch } from "@/components/useMatch";
import { meOf, opponentOf } from "@/lib/match";
import { REGIONS } from "@/lib/regions";

const regionKa = (key: string | null | undefined) => REGIONS.find((r) => r.key === key)?.ka ?? key ?? "";

// Fixed battle length: short and the same for everyone, so doing real
// push-ups is just faster and more comfortable than trying to game the
// detector for the full stretch of a longer set.
const BATTLE_DURATION_S = 30;

/** The bot gets into a plank before its first rep. */
const BOT_WARMUP_MS = 1000;
const botIntervalMs = (d: BotDifficulty) => (BATTLE_DURATION_S * 1000 - BOT_WARMUP_MS) / BOT_DIFFICULTIES[d].reps;

/** With nobody online the search can take forever, so offer a bot after this long. */
const OFFER_BOT_AFTER_S = 12;
/** Still nobody, and no bot picked: fight a made-up opponent. */
const GHOST_AFTER_S = 25;

type Phase =
  | "idle"
  | "guide"
  | "initializing"
  | "calibration"
  | "countdown"
  | "counting"
  | "finished"
  | "error";

/** Why a push-up was refused. */
const BODY_PROBLEMS: Record<BodyProblem, string> = {
  legs_hidden: "არ ჩაითვალა: ფეხები არ ჩანს · Not counted: can't see your feet",
  knees: "არ ჩაითვალა: მუხლებზე დგახარ · Not counted: you're on your knees",
  standing: "არ ჩაითვალა: დგახარ · Not counted: you're standing",
  phone_moved: "არ ჩაითვალა: ტელეფონი მოძრაობს · Not counted: the phone is moving",
  not_up: "არ ჩაითვალა: ზემოთ ხელები ბოლომდე გაშალე · Not counted: straighten your arms at the top",
};
/** Why nothing can be counted right now. */
const BODY_HINTS = {
  not_visible: "მხრები არ ჩანს · Can't see your shoulders",
  not_facing: "თავი კამერისკენ · Point your head at the camera",
  upright: "დადექი push-up პოზაში · Get into push-up position",
};

/** How long the camera waits for an answer about the tilt sensor. */
const TILT_ANSWER_MS = 10_000;

const CAMERA_ON_PHASES: Phase[] = ["initializing", "calibration", "countdown", "counting"];

/** Browser camera errors → what the player can do about it. */
function startErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (["NotAllowedError", "SecurityError", "NoCameraApiError"].includes(name) && isInAppBrowser(navigator.userAgent))
    return "კამერა ვერ ჩაირთო · The camera couldn't start here";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "კამერა დაბლოკილია. ბრაუზერის პარამეტრებში ჩართე კამერა ამ საიტისთვის და სცადე ისევ · Camera is blocked. Allow it for this site in your browser settings";
  if (name === "NoCameraApiError")
    return "ეს ბრაუზერი კამერას ვერ ხსნის. გახსენი საიტი Google Chrome-ში · Open this site in Google Chrome to use the camera";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "კამერა ვერ მოიძებნა · No camera found";
  if (name === "NotReadableError" || name === "AbortError")
    return "კამერას სხვა აპი იყენებს. დახურე ის და სცადე ისევ · Another app is using the camera";
  return "ვერ ჩაიტვირთა. შეამოწმე ინტერნეტი და სცადე ისევ · Couldn't load. Check your connection and try again";
}

async function getFrontCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error("Camera API unavailable"), { name: "NoCameraApiError" });
  }
  // Front-facing only: simple and reliably honored across browsers,
  // unlike "environment" which some mobile browsers silently ignore.
  // No forced resolution, so the device picks its natural, wider frame
  // instead of a cropped 16:9 that reads as "zoomed in".
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "user" }, width: { ideal: 1280 } },
      audio: false,
    });
  } catch (err) {
    // Asking again after a refusal would only show the player a second prompt.
    if (err instanceof Error && err.name === "NotAllowedError") throw err;
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  }
}

export default function PoseCounter({
  region,
  regionLabel,
  autoStart = false,
  botDifficulty = null,
  checkBody = false,
  phoneSetup = false,
  showTestNumbers = false,
  looseRules = false,
  checkTop = false,
  showDayLimit = true,
}: {
  region: string;
  regionLabel: string;
  autoStart?: boolean;
  botDifficulty?: BotDifficulty | null;
  /** Count by real depth instead of hands, and refuse knees, standing and a moving phone. Off = the old counter, kept to switch back quickly. */
  checkBody?: boolean;
  /** Teach leaning the phone on a wall, and check its angle while setting up. */
  phoneSetup?: boolean;
  /** Show the measured angle and knee score while counting. Testers only. */
  showTestNumbers?: boolean;
  /** Looser knee and phone checks: only for accounts in `testers.ts` until everyone gets them. */
  looseRules?: boolean;
  /** Refuse push-ups that don't start with the arms nearly straight: lying low and bobbing the head used to count. Testers first. */
  checkTop?: boolean;
  /** Say on the result screen when the daily limit cut the battle. */
  showDayLimit?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  /** The model while it loads, so trying again after a camera error doesn't download it twice. */
  const loadingRef = useRef<Promise<PoseLandmarker> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectLoopRef = useRef<() => void>(() => {});
  const repCounterRef = useRef(new RepCounter());
  const depthCounterRef = useRef(new DepthCounter());
  const legCheckRef = useRef(new LegCheck(looseRules, checkTop));
  const statsRef = useRef(new BattleStats());
  const aspectRef = useRef(0);
  /** Last frame where the body was readable, so a blurry frame or two doesn't throw a push-up away. */
  const lastBodyMsRef = useRef(-Infinity);
  const elbowSmoothRef = useRef(new RollingAverage(3));
  const startTimeRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const autoStartedRef = useRef(false);
  const startFlowRef = useRef<() => void>(() => {});
  const postureOkRef = useRef(false);
  const finishingRef = useRef(false);
  /** When each push-up was counted, in ms after the battle started. The server checks these. */
  const repTimesRef = useRef<number[]>([]);
  const battleRef = useRef<Promise<string | null> | null>(null);

  // No bot picked = a real match against a player from another region.
  const matchMode = !botDifficulty;
  const mm = useMatch();
  const opp = mm.match ? opponentOf(mm.match) : null;

  const { tilt, enable: enableTilt } = usePhoneTilt();

  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [bodyVisible, setBodyVisible] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [reps, setReps] = useState(0);
  const [botReps, setBotReps] = useState(0);
  const [hint, setHint] = useState("");
  const [elapsedS, setElapsedS] = useState(0);
  const [debugAngle, setDebugAngle] = useState<number | null>(null);
  const [depth, setDepth] = useState(0);
  const [repPhase, setRepPhase] = useState<"up" | "down">("up");
  const [repFlash, setRepFlash] = useState(0);
  const [refused, setRefused] = useState(0);
  const [lastVerdict, setLastVerdict] = useState<BodyVerdict | null>(null);
  const [reportStatus, setReportStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | SaveResult>("idle");
  const [dayLimit, setDayLimit] = useState<DayLimit | null>(null);
  /** The daily limit message replaces "added" / "not counted" when the limit cut this battle. */
  const limitShown = showDayLimit && dayLimit !== null && (saveStatus === "saved" || saveStatus === "uncounted");
  const [searchSecs, setSearchSecs] = useState(0);

  // How long we've been in the queue, for the searching screen.
  useEffect(() => {
    if (mm.queue !== "searching" || !mm.searchStartedAt) return;
    const started = mm.searchStartedAt;
    const t = setInterval(() => setSearchSecs(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(t);
  }, [mm.queue, mm.searchStartedAt]);

  // Nobody showed up: start a battle against a made-up opponent.
  const playGhost = mm.playGhost;
  const waitingId = mm.match?.id ?? null;
  useEffect(() => {
    if (phase === "calibration" && mm.queue === "searching" && searchSecs >= GHOST_AFTER_S) playGhost(region, waitingId);
  }, [phase, mm.queue, searchSecs, playGhost, region, waitingId]);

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

  /** Starts the download, or picks up the one already running. */
  function loadModel(): Promise<PoseLandmarker> {
    if (landmarkerRef.current) return Promise.resolve(landmarkerRef.current);
    loadingRef.current ??= loadPoseLandmarker((done) => setLoadPct(Math.floor(done * 100))).then(
      (landmarker) => {
        loadingRef.current = null;
        if (mountedRef.current) landmarkerRef.current = landmarker;
        else landmarker.close();
        return landmarker;
      },
      (err) => {
        loadingRef.current = null;
        throw err;
      }
    );
    return loadingRef.current;
  }

  async function startFlow() {
    setErrorMessage("");
    setCameraOn(false);
    setBodyVisible(false);
    setSaveStatus("idle");
    setDayLimit(null);
    setSearchSecs(0);
    setPhase("initializing");
    try {
      // Camera first: players see themselves right away while the model downloads.
      const model = loadModel();
      model.catch(() => {}); // Handled below, once the camera is on.
      // One question at a time. The limit is for browsers that never answer.
      if (phoneSetup) await Promise.race([enableTilt(), new Promise((r) => setTimeout(r, TILT_ANSWER_MS))]);
      if (!mountedRef.current) return;
      const stream = await getFrontCameraStream();
      // With permission already given, the camera can be faster than the first render of the <video>.
      while (mountedRef.current && !videoRef.current) await new Promise((r) => setTimeout(r, 16));
      if (!mountedRef.current || !videoRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraOn(true);
      await model;
      if (!mountedRef.current) return;

      setPhase("calibration");
      // Start looking for an opponent right away; you finish setting up the phone while you wait.
      if (matchMode) mm.search();
    } catch (err) {
      if (!mountedRef.current) return;
      console.error("Could not start the battle:", err);
      stopCamera();
      setErrorMessage(startErrorMessage(err));
      setPhase("error");
    }
  }

  /** Battle links start by themselves, but the first time a player learns where to put the phone. */
  function autoStartFlow() {
    if (!phoneSetup || phoneGuideSeen()) return startFlow();
    setPhase("guide");
    loadModel().catch(() => {}); // Tried again, with a message, when the camera starts.
  }

  useEffect(() => {
    startFlowRef.current = autoStartFlow;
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
    const world = result.worldLandmarks[0];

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

    if (landmarks && checkBody) {
      const aspect = video.videoWidth / video.videoHeight;
      const { status, frame } = readBody(landmarks, aspect);
      if (phase === "calibration") {
        setBodyVisible(status !== "not_visible" && feetInPicture(landmarks));
      } else if (phase === "counting") {
        const now = performance.now();
        aspectRef.current = aspect;
        statsRef.current.frame(status, feetInPicture(landmarks));
        if (status !== "ok" || !frame) {
          if (now - lastBodyMsRef.current > BODY_GAP_MS) {
            postureOkRef.current = false;
            depthCounterRef.current.interrupt();
            legCheckRef.current.reset();
            setDepth(0);
            setRepPhase("up");
            setHint(status === "ok" ? "" : BODY_HINTS[status]);
          }
        } else {
          lastBodyMsRef.current = now;
          postureOkRef.current = true;
          legCheckRef.current.update(landmarks, world, aspect, now);
          const result = depthCounterRef.current.update(frame, now);
          statsRef.current.depth(result.depth);
          setDepth(result.depth);
          setRepPhase(result.state);
          setHint("");
          if (result.repJustCounted) {
            const verdict = legCheckRef.current.judge(result.topHeight);
            statsRef.current.verdict(verdict);
            setLastVerdict(verdict);
            if (verdict.problem) {
              setRefused((n) => n + 1);
            } else {
              repTimesRef.current.push(Math.round(now - startTimeRef.current));
              setReps(repTimesRef.current.length);
              setRepFlash((n) => n + 1);
            }
          }
        }
      }
    } else if (landmarks) {
      const { elbowAngleDeg, armsVisible, inPushUpPosture, repFrame } = upperBodyReading(landmarks);

      if (phase === "calibration") {
        setBodyVisible(armsVisible);
      } else if (phase === "counting") {
        postureOkRef.current = armsVisible && inPushUpPosture;
        if (armsVisible && inPushUpPosture && repFrame) {
          setDebugAngle(elbowSmoothRef.current.push(elbowAngleDeg));
          const now = performance.now();
          const {
            reps: newReps,
            repJustCounted,
            depth: newDepth,
            state: newRepPhase,
          } = repCounterRef.current.update(repFrame, now);
          setDepth(newDepth);
          setRepPhase(newRepPhase);
          if (repJustCounted) {
            repTimesRef.current.push(Math.round(now - startTimeRef.current));
            setReps(newReps);
            setRepFlash((n) => n + 1);
          }
          setHint("");
        } else if (!armsVisible) {
          repCounterRef.current.interrupt();
          setDebugAngle(null);
          setDepth(0);
          setRepPhase("up");
          setHint("ვერ ვხედავ ხელებს · Can't see your arms");
        } else {
          repCounterRef.current.interrupt();
          setDebugAngle(null);
          setDepth(0);
          setRepPhase("up");
          setHint("დადექი push-up პოზაში · Get into push-up position");
        }
      }
    } else if (phase === "calibration") {
      setBodyVisible(false);
    } else if (phase === "counting") {
      statsRef.current.frame("nobody");
      // Without the body check lastBodyMsRef is never set, so this always starts over.
      if (performance.now() - lastBodyMsRef.current > BODY_GAP_MS) {
        repCounterRef.current.interrupt();
        depthCounterRef.current.interrupt();
        legCheckRef.current.reset();
      }
    }

    rafRef.current = requestAnimationFrame(() => detectLoopRef.current());
  }, [phase, checkBody]);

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

  /** Reset everything and start the 30s clock. `startedAtMs` (local clock) aligns both phones in a match. */
  function beginCounting(startedAtMs?: number) {
    repCounterRef.current.reset();
    depthCounterRef.current.reset();
    legCheckRef.current = new LegCheck(looseRules, checkTop);
    statsRef.current = new BattleStats();
    lastBodyMsRef.current = -Infinity;
    elbowSmoothRef.current.reset();
    repTimesRef.current = [];
    setReps(0);
    setRefused(0);
    setLastVerdict(null);
    setBotReps(0);
    setDepth(0);
    setElapsedS(0);
    setRepPhase("up");
    setReportStatus("idle");
    finishingRef.current = false;
    startTimeRef.current = performance.now() - (startedAtMs ? Math.max(0, Date.now() - startedAtMs) : 0);
    setPhase("counting");
  }
  const beginCountingRef = useRef(beginCounting);
  useEffect(() => {
    beginCountingRef.current = beginCounting;
  });

  // Match: count down to the shared start time the server picked.
  const startsAt = mm.match?.status === "matched" ? mm.match.starts_at : null;
  useEffect(() => {
    if (!matchMode || !startsAt) return;
    if (phase !== "calibration" && phase !== "countdown") return;
    const startLocal = new Date(startsAt).getTime() - mm.offsetMs;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const left = startLocal - Date.now();
      if (left <= 0) {
        beginCountingRef.current(startLocal);
        return;
      }
      setPhase("countdown");
      setCountdown(Math.ceil(left / 1000));
      t = setTimeout(tick, Math.min(200, left));
    };
    t = setTimeout(tick, 0);
    return () => clearTimeout(t);
  }, [matchMode, startsAt, mm.offsetMs, phase]);

  // Match: tell the server about each rep as it happens.
  const reportReps = mm.reportReps;
  useEffect(() => {
    if (matchMode && phase === "counting" && reps > 0) reportReps(reps);
  }, [matchMode, phase, reps, reportReps]);

  // Countdown 3-2-1 -> counting (bot practice).
  useEffect(() => {
    if (matchMode || phase !== "countdown") return;
    if (countdown === 0) {
      const t = setTimeout(() => beginCountingRef.current(), 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [matchMode, phase, countdown]);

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

  // Bot opponent: its reps are spread over the whole battle so it always ends
  // on its set total, with some jitter so it doesn't feel mechanical.
  useEffect(() => {
    if (phase !== "counting" || !botDifficulty) return;
    const total = BOT_DIFFICULTIES[botDifficulty].reps;
    const intervalMs = botIntervalMs(botDifficulty);
    let timer: ReturnType<typeof setTimeout>;
    function scheduleRep(n: number) {
      if (n > total) return;
      const at = BOT_WARMUP_MS + (n - 0.5 + (Math.random() - 0.5) * 0.3) * intervalMs;
      timer = setTimeout(() => {
        setBotReps(n);
        scheduleRep(n + 1);
      }, startTimeRef.current + at - performance.now());
    }
    scheduleRep(1);
    return () => clearTimeout(timer);
  }, [phase, botDifficulty]);

  function startCountdown() {
    battleRef.current = startBattle();
    setCountdown(3);
    setPhase("countdown");
  }

  async function finish() {
    if (finishingRef.current) return;
    finishingRef.current = true;
    if (checkBody) {
      const seconds = (performance.now() - startTimeRef.current) / 1000;
      statsRef.current.send(repTimesRef.current.length, seconds, matchMode ? "match" : "bot", tilt.state === "on" ? tilt.lean : null, aspectRef.current);
    }
    stopCamera();
    setPhase("finished");
    await saveScore();
  }

  async function saveScore() {
    setSaveStatus("saving");
    const repMs = repTimesRef.current.slice(0, reps);
    // A match (or its made-up stand-in) saves itself; a bot battle is saved here.
    const saved = botDifficulty
      ? await finishBattle(battleRef.current, reps, repMs, { kind: botDifficulty, reps: botReps })
      : await mm.finish(reps, repMs);
    setSaveStatus(saved.status);
    setDayLimit(saved.dayLimit);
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

  async function cancelSearch() {
    stopCamera();
    setPhase("idle");
    await mm.cancel();
  }

  /** Leave the queue first, so nobody gets matched with a player who is gone. */
  async function playBot(difficulty: BotDifficulty) {
    await cancelSearch();
    // A full load, like the bot links on /workout, so the camera and counter start clean.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/workout/session?start=1&bot=${difficulty}`);
  }

  const cameraActive = CAMERA_ON_PHASES.includes(phase);
  const searching = matchMode && mm.queue === "searching";
  /** The lights need room, and so do the bot buttons while searching. */
  const settingUp = phoneSetup && (phase === "initializing" || phase === "calibration");
  const offerBot = searchSecs >= OFFER_BOT_AFTER_S;
  const rivalReps = botDifficulty ? botReps : opp ? opp.reps : null;
  const oppLabel = opp?.name
    ? { ka: opp.name, en: `${regionKa(opp.region)} · მოწინააღმდეგე` }
    : { ka: "მოწინააღმდეგე", en: "Opponent" };

  // Match result, once the server has closed the match.
  const final = matchMode && mm.match ? mm.match : null;
  const myUser = final ? meOf(final).user : null;
  const outcome: "won" | "lost" | "tie" | "pending" | null = !final
    ? null
    : final.status !== "finished"
      ? "pending"
      : final.winner === null
        ? "tie"
        : final.winner === myUser
          ? "won"
          : "lost";

  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 overflow-hidden px-4 py-3">
      {cameraActive && (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="relative min-h-0 flex-1">
            <OpponentStage
              phase={phase === "counting" ? "fighting" : "waiting"}
              repTrigger={rivalReps ?? 0}
              repIntervalMs={
                botDifficulty
                  ? botIntervalMs(botDifficulty)
                  : mm.ghost
                    ? (BATTLE_DURATION_S * 1000) / mm.ghost.repAtMs.length
                    : undefined
              }
              label={
                botDifficulty
                  ? { ka: `ბოტი · ${BOT_DIFFICULTIES[botDifficulty].ka}`, en: `Bot · ${BOT_DIFFICULTIES[botDifficulty].en}` }
                  : oppLabel
              }
              reps={rivalReps ?? undefined}
              look={botDifficulty ? BOT_LOOKS[botDifficulty] : (mm.theirLook ?? BEGINNER)}
              color={lookColor(opp?.region)}
              aside={phase === "countdown"}
            />

            {searching && phase === "calibration" && (
              <div className={"absolute inset-0 flex flex-col items-center justify-center rounded-2xl text-center backdrop-blur-sm " + (phoneSetup ? "z-20 gap-2 bg-black/90 px-4" : "gap-4 bg-black/75 px-6")}>
                {!(phoneSetup && offerBot) && (
                  <div className="pulse-ring relative flex h-16 w-16 items-center justify-center rounded-full bg-accent/20">
                    <span className="h-3 w-3 animate-ping rounded-full bg-accent" />
                  </div>
                )}
                <div className={phoneSetup && offerBot ? "[@media(max-height:620px)]:hidden" : ""}>
                  <p className="text-base font-extrabold">ვეძებთ მოწინააღმდეგეს…</p>
                  <p className="text-xs text-muted">Finding a player from another region</p>
                </div>
                <p className="tabular font-mono text-2xl font-bold text-white/80">
                  {Math.floor(searchSecs / 60)}:{String(searchSecs % 60).padStart(2, "0")}
                </p>
                {offerBot && (
                  <div className="rise-in w-full">
                    <p className="text-sm font-bold">ჯერ არავინაა. ებრძოლე ბოტს!</p>
                    <p className="text-[11px] text-muted">ქულა მაინც შენს რეგიონს ემატება · Still counts for your region</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(Object.keys(BOT_DIFFICULTIES) as BotDifficulty[]).map((key) => (
                        <button key={key} onClick={() => playBot(key)} className="btn btn-primary px-2 py-2.5 text-sm">
                          {BOT_DIFFICULTIES[key].ka}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {mm.error && (
                  <p className="text-[11px] text-[#ff7b80]">კავშირის პრობლემა, ვცდილობთ ისევ… · Connection issue, retrying</p>
                )}
              </div>
            )}

            {phase === "initializing" && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/60">
                <div className="w-full max-w-[220px] px-4 text-center">
                  <p className="text-sm font-bold">
                    {loadPct < 100 ? "იტვირთება…" : cameraOn ? "თითქმის მზადაა…" : "ველოდებით კამერას…"}{" "}
                    {loadPct < 100 && <span className="tabular">{loadPct}%</span>}
                  </p>
                  <p className="text-[11px] text-muted">
                    {loadPct < 100 ? "Loading, only slow the first time" : cameraOn ? "Almost ready" : "Waiting for the camera"}
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${Math.max(4, loadPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {phase === "countdown" && (
              <div className="absolute inset-y-0 right-0 z-10 flex w-1/2 flex-col items-center justify-center gap-2 rounded-r-2xl bg-gradient-to-l from-black/60 to-transparent pr-2">
                {matchMode && opp?.name && (
                  <p className="rise-in text-center text-xs font-bold leading-snug text-success">
                    მოწინააღმდეგე ნაპოვნია
                    <br />
                    Match found
                  </p>
                )}
                <span
                  key={countdown}
                  className="rise-in text-8xl font-black italic text-white drop-shadow-[0_0_30px_rgba(229,38,47,0.9)]"
                >
                  {countdown === 0 ? "GO!" : countdown}
                </span>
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
            <div className="card relative shrink-0 overflow-hidden px-3 pb-2.5 pt-2">
              <div className="flex items-center justify-around gap-4">
                <div className="text-center">
                  <div className="tabular text-4xl font-black leading-none text-accent">{reps}</div>
                  <div className="mt-1 text-[10px] font-semibold text-muted">აჯიმანია</div>
                </div>
                <div className="text-center">
                  <div
                    className={
                      "tabular text-4xl font-black leading-none " +
                      (BATTLE_DURATION_S - elapsedS <= 5 ? "animate-pulse text-gold" : "")
                    }
                  >
                    {Math.max(0, BATTLE_DURATION_S - elapsedS)}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-muted">წამი დარჩა</div>
                </div>
                {rivalReps !== null && (
                  <div className="text-center">
                    <div className="tabular text-4xl font-black leading-none text-gold">{rivalReps}</div>
                    <div className="mt-1 text-[10px] font-semibold text-muted">{botDifficulty ? "ბოტი" : "მოწინააღმდეგე"}</div>
                  </div>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/5">
                <div
                  className="h-full bg-gradient-to-r from-accent to-gold transition-[width] duration-300 ease-linear"
                  style={{ width: `${Math.min(100, (elapsedS / BATTLE_DURATION_S) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Your camera: a wide strip along the bottom, with the live depth meter. */}
          <div
            className={
              (settingUp ? "h-[32dvh]" : checkBody ? "h-[46dvh]" : "aspect-video") +
              " relative w-full shrink-0 overflow-hidden rounded-2xl border border-accent/30 bg-black shadow-[0_10px_30px_-12px_rgba(229,38,47,0.5)]"
            }
          >
            <video
              ref={videoRef}
              className={"absolute inset-0 h-full w-full " + (checkBody ? "object-contain" : "object-cover")}
              style={{ transform: "scaleX(-1)" }}
              playsInline
              muted
            />
            <canvas
              ref={canvasRef}
              className={"absolute inset-0 h-full w-full " + (checkBody ? "object-contain" : "object-cover")}
              style={{ transform: "scaleX(-1)" }}
            />
            <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-md">
              შენ <span className="font-medium text-muted">· You</span>
            </span>
            {phase === "counting" && debugAngle !== null && (
              <span className="tabular absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-white/70">
                {Math.round(debugAngle)}°
              </span>
            )}
            {phase === "counting" && (
              <DepthMeter depth={depth} repPhase={repPhase} flash={repFlash} target={checkBody ? TARGET_DEPTH : 1} />
            )}
            {phase === "counting" && repFlash > 0 && (
              <span
                key={repFlash}
                className="rep-pop pointer-events-none absolute left-1/2 top-1/2 text-5xl font-black text-success drop-shadow-[0_0_16px_rgba(52,211,153,0.8)]"
              >
                +1
              </span>
            )}
            {showTestNumbers && phase === "counting" && (
              <span className="tabular absolute left-2 top-9 rounded-lg bg-black/70 px-2 py-1 text-[11px] font-bold leading-tight">
                ტესტი · არ ჩაითვალა: {refused}
                {tilt.state === "on" && <span className="block font-medium text-muted">კუთხე · Angle {tilt.lean}°</span>}
                {lastVerdict && (
                  <span className="block font-medium text-muted">მუხლი · Knee {lastVerdict.kneeScore.toFixed(2)}</span>
                )}
                {lastVerdict && (
                  <span className="block font-medium text-muted">სიმაღლე · Top {lastVerdict.topHeight.toFixed(2)}</span>
                )}
              </span>
            )}
            {lastVerdict?.problem && !hint && phase === "counting" && (
              <div className="absolute bottom-2 left-1/2 max-w-[70%] -translate-x-1/2 rounded-full bg-accent px-3 py-1 text-center text-[11px] font-bold leading-tight text-white">
                {BODY_PROBLEMS[lastVerdict.problem]}
              </div>
            )}
            {hint && phase === "counting" && (
              <div className="absolute bottom-2 left-1/2 max-w-[70%] -translate-x-1/2 rounded-full bg-gold/95 px-3 py-1 text-center text-[11px] font-bold leading-tight text-black">
                {hint}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === "guide" && <PhoneGuide onReady={startFlow} />}

      {phase === "idle" && (
        <div className="card relative flex flex-1 flex-col items-center justify-center gap-6 overflow-hidden px-6 py-8 text-center">
          <div
            className="pointer-events-none absolute left-1/2 top-[38%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-3xl"
            aria-hidden
          />
          <span className="chip relative text-muted">
            {botDifficulty ? `ბოტი · ${BOT_DIFFICULTIES[botDifficulty].ka}` : regionLabel}
          </span>
          <button
            onClick={startFlow}
            aria-label="Start workout"
            className="pulse-ring relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-b from-[#f0343d] to-accent text-accent-foreground shadow-[0_16px_40px_-10px_rgba(229,38,47,0.9)] transition active:scale-95"
          >
            <CameraIcon className="h-11 w-11" />
          </button>
          <div className="relative">
            <p className="text-lg font-extrabold">დააჭირე და დაიწყე</p>
            <p className="text-sm text-muted">Tap to turn on the camera</p>
          </div>
          <ul className="relative flex w-full flex-col gap-2 text-left">
            {[
              phoneSetup
                ? { Icon: PhoneStandIcon, ka: "მიაყუდე ტელეფონი კედელზე, თითქმის სწორად", en: "Lean your phone on a wall, almost straight up" }
                : { Icon: PhoneStandIcon, ka: "ტელეფონი იატაკზე, შენკენ მიმართული", en: "Phone on the floor, facing you" },
              checkBody
                ? { Icon: CameraIcon, ka: "მხრები და ფეხები კადრში უნდა ჩანდეს", en: "Shoulders and feet in frame" }
                : { Icon: CameraIcon, ka: "მხრები და ხელები კადრში უნდა ჩანდეს", en: "Shoulders and hands in frame" },
              { Icon: TimerIcon, ka: `${BATTLE_DURATION_S} წამი — რაც შეიძლება მეტი`, en: `${BATTLE_DURATION_S} seconds, max reps` },
              ...(matchMode
                ? [{ Icon: BoltIcon, ka: "მოწინააღმდეგე სხვა რეგიონიდან", en: "Live opponent from another region" }]
                : []),
            ].map(({ Icon, ka, en }) => (
              <li key={ka} className="flex items-center gap-3 rounded-xl border border-border bg-black/25 px-3 py-2.5">
                <Icon className="h-5 w-5 shrink-0 text-accent" />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold leading-tight">{ka}</p>
                  <p className="text-[11px] text-muted">{en}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {phase === "initializing" && <OpenInBrowser path="/login" />}
      {phoneSetup && phase === "initializing" && cameraOn && (
        <div className="card p-2">
          <SetupLights tilt={tilt} bodyVisible={false} looking={false} onAskTilt={enableTilt} />
        </div>
      )}
      {phase === "initializing" && !(phoneSetup && cameraOn) && (
        <p className="text-center text-sm text-muted">
          {cameraOn
            ? "დადე ტელეფონი იატაკზე, შენკენ მიმართული · Put the phone on the floor, facing you"
            : "თუ ტელეფონი კამერას გკითხავს, დააჭირე „დაშვებას“ · Tap Allow if asked for the camera"}
        </p>
      )}

      {phase === "error" && (
        <div className="card flex flex-1 flex-col items-center justify-center gap-4 border-accent/30 px-6 py-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
            <CameraIcon className="h-7 w-7" />
          </span>
          <p className="text-sm text-[#ff7b80]">{errorMessage || "Something went wrong."}</p>
          <button onClick={startFlow} className="btn btn-primary">
            სცადე ისევ / Try again
          </button>
          <OpenInBrowser path="/login" />
        </div>
      )}

      {phoneSetup && phase === "calibration" && (
        <div className="card flex flex-col gap-2 p-2">
          <SetupLights tilt={tilt} bodyVisible={bodyVisible} looking onAskTilt={enableTilt} />
          {matchMode ? (
            <button onClick={cancelSearch} className="btn btn-ghost w-full py-1.5 text-sm">
              გაუქმება
            </button>
          ) : (
            <button onClick={startCountdown} className="btn btn-primary w-full py-2.5">
              დაწყება
            </button>
          )}
        </div>
      )}

      {!phoneSetup && phase === "calibration" && (
        <div className="card flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <div
              className={
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold " +
                (bodyVisible ? "bg-success/15 text-success" : "bg-gold/15 text-gold")
              }
            >
              <span className={"h-1.5 w-1.5 rounded-full " + (bodyVisible ? "bg-success" : "animate-pulse bg-gold")} />
              {bodyVisible ? "მზადაა! · Ready" : checkBody ? "მხრები და ფეხები ჯერ არ ჩანს" : "ხელები ჯერ არ ჩანს"}
            </div>
            <p className="mt-1 text-[11px] leading-snug text-muted">
              {matchMode
                ? "დაყენდი სანამ ვეძებთ · Get set up while we search"
                : checkBody
                  ? "მხრები და ფეხები კამერაში უნდა ჩანდეს · Shoulders & feet in frame"
                  : "მხრები და ხელები კამერაში უნდა ჩანდეს · Shoulders & hands in frame"}
            </p>
          </div>
          {matchMode ? (
            <button onClick={cancelSearch} className="btn btn-ghost shrink-0 px-4">
              გაუქმება
            </button>
          ) : (
            <button onClick={startCountdown} className="btn btn-primary shrink-0 px-5">
              დაწყება
            </button>
          )}
        </div>
      )}

      {phase === "counting" && !matchMode && (
        <button onClick={finish} className="btn btn-ghost py-2.5">
          დასრულება / Finish
        </button>
      )}

      {phase === "finished" && (
        <div className="card rise-in relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6 py-6 text-center">
          <div
            className="pointer-events-none absolute left-1/2 top-1/4 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-3xl"
            aria-hidden
          />
          <p className="eyebrow relative">{regionLabel}</p>
          <p className="tabular relative bg-gradient-to-b from-white to-[#ff8a8f] bg-clip-text text-7xl font-black leading-none text-transparent">
            +{reps}
          </p>
          <p className="relative text-sm text-muted">
            აჯიმანია · push-ups · {elapsedS} წმ
          </p>
          {refused > 0 && (
            <p className="relative text-xs text-gold">
              არ ჩაითვალა: {refused} · Not counted: {refused}
            </p>
          )}

          {botDifficulty && (
            <div
              className={
                "relative rounded-xl px-4 py-2 text-sm font-bold " +
                (reps > botReps ? "bg-success/15 text-success" : "bg-gold/15 text-gold")
              }
            >
              {reps > botReps
                ? `მოიგე ბოტთან! ${reps} : ${botReps}`
                : reps === botReps
                  ? `ფრე! ${reps} : ${botReps}`
                  : `ბოტმა მოიგო ${reps} : ${botReps}`}
              <span className="block text-[11px] font-medium opacity-80">
                {reps > botReps ? "You beat the bot" : reps === botReps ? "It's a tie" : "The bot won this time"}
              </span>
            </div>
          )}

          {matchMode && final && outcome && (
            <div
              className={
                "relative w-full rounded-xl px-4 py-3 text-sm font-bold " +
                (outcome === "won"
                  ? "bg-success/15 text-success"
                  : outcome === "pending"
                    ? "bg-white/5 text-muted"
                    : "bg-gold/15 text-gold")
              }
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wider opacity-70">შენ</p>
                  <p className="tabular text-2xl font-black">{meOf(final).reps}</p>
                </div>
                <p className="text-xs font-extrabold opacity-70">VS</p>
                <div className="min-w-0 text-right">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider opacity-70">
                    {opp?.name} · {regionKa(opp?.region)}
                  </p>
                  <p className="tabular text-2xl font-black">{opp?.reps ?? 0}</p>
                </div>
              </div>
              <p className="mt-1">
                {outcome === "won"
                  ? "მოიგე! · You won"
                  : outcome === "lost"
                    ? "წააგე, შემდეგ ჯერზე! · You lost"
                    : outcome === "tie"
                      ? "ფრე! · It's a tie"
                      : "ველოდებით მოწინააღმდეგის შედეგს… · Waiting for opponent"}
              </p>
            </div>
          )}

          <div className="relative min-h-5">
            {limitShown ? (
              <p className="text-xs font-semibold text-gold">
                {dayLimit.counted > 0
                  ? `ჩაითვალა ${dayLimit.counted} / ${dayLimit.did} · დღეში ${dayLimit.limit} აჯიმანია ითვლება`
                  : `დღის ლიმიტი ამოიწურა: დღეში ${dayLimit.limit} აჯიმანია ითვლება`}
                <br />
                <span className="font-normal text-muted">ისევ ჩაგეთვლება 00:00-დან · Daily limit, resets at midnight</span>
              </p>
            ) : (
              <>
                {saveStatus === "saving" && <p className="text-xs text-muted">ინახება… / Saving…</p>}
                {saveStatus === "saved" && (
                  <p className="text-xs font-semibold text-success">✓ დაემატა რეიტინგში / Added to the leaderboard</p>
                )}
                {saveStatus === "uncounted" && (
                  <p className="text-xs text-gold">ეს შედეგი რეიტინგში არ ჩაითვალა / Not counted on the leaderboard</p>
                )}
                {saveStatus === "error" && (
                  <p className="text-xs text-[#ff7b80]">
                    ვერ შეინახა / Couldn&apos;t save ·{" "}
                    <button onClick={saveScore} className="font-bold underline">
                      სცადე ისევ
                    </button>
                  </p>
                )}
              </>
            )}
          </div>

          <div className="relative grid w-full grid-cols-2 gap-3">
            <button onClick={startFlow} className="btn btn-primary">
              {matchMode ? "ახალი ბრძოლა" : "თავიდან"}
            </button>
            <a href="/leaderboard" className="btn btn-ghost">
              რეიტინგი
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
