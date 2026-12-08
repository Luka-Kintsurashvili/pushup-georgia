import type { Tilt } from "@/components/usePhoneTilt";

const GUIDE_SEEN_KEY = "aizide.phoneGuideSeen";

export function phoneGuideSeen(): boolean {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === "1";
  } catch {
    return false; // Private mode: showing it again does no harm.
  }
}

function rememberPhoneGuide() {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, "1");
  } catch {}
}

const REP = { dur: "2.2s", repeatCount: "indefinite", calcMode: "spline", keyTimes: "0;0.45;0.55;1", keySplines: ".4 0 .6 1;0 0 1 1;.4 0 .6 1" };
const rep = (up: string, down: string) => `${up};${down};${down};${up}`;

/** A phone leaning on the wall, with a player doing push-ups facing it. */
function GuidePicture() {
  return (
    <svg viewBox="0 0 320 170" className="w-full" role="img" aria-label="ტელეფონი კედელზეა მიყუდებული, მოთამაშე მისკენ აკეთებს აჯიმანიას">
      <rect x="0" y="0" width="34" height="150" fill="#fff" opacity=".1" />
      <path d="M34 0V150" stroke="#fff" strokeOpacity=".45" strokeWidth="3" />
      <path d="M0 40H34M0 80H34M0 120H34M17 0V40M9 40V80M24 80V120M14 120V150" stroke="#fff" strokeOpacity=".14" strokeWidth="1.5" />
      <path d="M0 150H320" stroke="#e5262f" strokeWidth="3" strokeLinecap="round" />
      {/* What the camera has to see: from the shoulders to the feet. */}
      <path d="M50 122L306 36V149Z" fill="#34d399" opacity=".1" />
      <g className="phone-lean">
        <rect x="46" y="92" width="8" height="57" rx="3" fill="#f7f6f2" />
        <rect x="53" y="97" width="2.5" height="47" rx="1" fill="#34d399" />
      </g>
      <g stroke="#f7f6f2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <polyline strokeWidth="13" points="158,92 222,117">
          <animate attributeName="points" values={rep("158,92 222,117", "152,126 220,133")} {...REP} />
        </polyline>
        <polyline strokeWidth="9" points="222,117 290,143">
          <animate attributeName="points" values={rep("222,117 290,143", "220,133 290,143")} {...REP} />
        </polyline>
        <polyline strokeWidth="8" points="158,94 158,120 157,145">
          <animate attributeName="points" values={rep("158,94 158,120 157,145", "154,126 178,122 157,145")} {...REP} />
        </polyline>
      </g>
      <circle cx="139" cy="80" r="12" fill="#f7f6f2">
        <animate attributeName="cy" values={rep("80", "118")} {...REP} />
        <animate attributeName="cx" values={rep("139", "131")} {...REP} />
      </circle>
    </svg>
  );
}

/** Shown before the first battle, while the push-up model downloads in the background. */
export function PhoneGuide({ onReady }: { onReady: () => void }) {
  return (
    <div className="card flex min-h-0 flex-1 flex-col gap-3 px-5 py-4 text-center">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="my-auto flex flex-col items-center gap-4">
          <div className="w-full max-w-[320px] overflow-hidden rounded-2xl border border-border bg-black/40">
            <GuidePicture />
          </div>
          <div>
            <h2 className="text-[22px] font-black leading-tight">მიაყუდე ტელეფონი კედელზე</h2>
            <p className="mt-1 text-base font-bold text-success">თითქმის სწორად უნდა იდგეს</p>
            <p className="mt-1 text-xs text-muted">Lean your phone on a wall, almost straight up</p>
          </div>
          <ul className="w-full space-y-2 text-left text-[13px] font-semibold leading-snug">
            <li className="rounded-xl border border-border bg-black/25 px-3 py-2.5">
              დადექი თავით ტელეფონისკენ, მხრები და ფეხები უნდა ჩანდეს
              <span className="block text-[11px] font-normal text-muted">Head towards the phone, shoulders and feet in the picture</span>
            </li>
            <li className="rounded-xl border border-border bg-black/25 px-3 py-2.5">
              კედელი არ არის? მიაყუდე ბოთლს ან ჩანთას
              <span className="block text-[11px] font-normal text-muted">No wall? Use a bottle or a bag</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="w-full shrink-0">
        <button
          onClick={() => {
            rememberPhoneGuide();
            onReady();
          }}
          className="btn btn-primary w-full py-3.5 text-base"
        >
          გასაგებია
        </button>
        <p className="mt-2 text-[11px] leading-tight text-muted">თუ ტელეფონი რამეს გკითხავს, დააჭირე „დაშვებას“ · Tap Allow if asked</p>
      </div>
    </div>
  );
}

type Light = "good" | "bad" | "wait";
const LIGHT: Record<Light, string> = {
  good: "border-success/50 bg-success/15 text-success",
  bad: "border-accent/60 bg-accent/20 text-[#ff8a90]",
  wait: "border-gold/40 bg-gold/10 text-gold",
};

const ANGLE_TEXT = {
  ok: ["იდეალურია!", "ტელეფონი სწორად დგას · Perfect"],
  too_flat: ["ძალიან დახრილია", "მიაყუდე კედელზე · Lean it on a wall"],
  forward: ["წინ იხრება", "ოდნავ უკან გადასწიე · Tip it back"],
} as const;

/** A side view of the phone, at the angle it really stands. */
function PhoneAngle({ lean }: { lean: number }) {
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" aria-hidden>
      <path d="M3 32H33" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
      <rect x="24" y="6" width="5" height="25" rx="2" fill="currentColor" transform={`rotate(${lean - 90} 29 31)`} />
    </svg>
  );
}

function BodyIcon() {
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="currentColor" aria-hidden>
      <circle cx="18" cy="9" r="5.5" />
      <path d="M8 31V22a7 7 0 0 1 7-5h6a7 7 0 0 1 7 5v9Z" />
    </svg>
  );
}

function Row({ light, icon, ka, en }: { light: Light; icon: React.ReactNode; ka: string; en: string }) {
  return (
    <div className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1 ${LIGHT[light]}`}>
      {icon}
      <div className="min-w-0 flex-1 text-left">
        <p className="text-[15px] font-extrabold leading-tight">{ka}</p>
        <p className="truncate text-[11px] leading-tight opacity-80">{en}</p>
      </div>
      <span className="w-5 shrink-0 text-center text-xl font-black" aria-hidden>
        {light === "good" ? "✓" : light === "bad" ? "!" : "…"}
      </span>
    </div>
  );
}

/** Two lights while the player sets up: is the phone upright, and is the whole body in the picture? They never block the battle. */
export function SetupLights({ tilt, bodyVisible, looking, onAskTilt }: { tilt: Tilt; bodyVisible: boolean; looking: boolean; onAskTilt: () => void }) {
  return (
    <div className="flex w-full flex-col gap-1" data-testid="setup-lights">
      {tilt.state === "on" ? (
        <Row
          light={tilt.verdict === "ok" ? "good" : "bad"}
          icon={
            <span className="flex shrink-0 items-center gap-1">
              <PhoneAngle lean={tilt.lean} />
              <span className="tabular w-9 text-base font-black">{tilt.lean}°</span>
            </span>
          }
          ka={ANGLE_TEXT[tilt.verdict][0]}
          en={ANGLE_TEXT[tilt.verdict][1]}
        />
      ) : tilt.state === "needs_tap" ? (
        <button onClick={onAskTilt} className="w-full">
          <Row light="wait" icon={<PhoneAngle lean={80} />} ka="შეამოწმე კუთხე" en="შეეხე აქ · Tap to check the angle" />
        </button>
      ) : (
        <Row light="wait" icon={<PhoneAngle lean={80} />} ka="მიაყუდე კედელზე" en="თითქმის სწორად · Almost straight up" />
      )}
      <Row
        light={bodyVisible ? "good" : "wait"}
        icon={<BodyIcon />}
        ka={bodyVisible ? "კარგად ჩანხარ!" : looking ? "სრულად არ ჩანხარ" : "სრულად უნდა ჩანდე"}
        en={bodyVisible ? "მხრები და ფეხები კადრშია · We see you" : "მხრები და ფეხები კადრში · Shoulders & feet"}
      />
    </div>
  );
}
