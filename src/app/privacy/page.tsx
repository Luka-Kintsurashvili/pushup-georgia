import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/Brand";

export const metadata: Metadata = { title: "კონფიდენციალურობა / Privacy", alternates: { canonical: "/privacy" }, robots: { index: false } };

const CONTACT_EMAIL = "aizidege@googlegroups.com";

type Section = { title: string; items: string[] };

const KA: Section[] = [
  {
    title: "კამერა",
    items: [
      "კამერის ვიდეო მუშავდება მხოლოდ შენს მოწყობილობაზე. ჩვენ მას არ ვიწერთ, არ ვინახავთ და არ ვაგზავნით.",
      "მოძრაობის ამოსაცნობად ვიყენებთ Google MediaPipe-ს. ის Google-ს უგზავნის ტექნიკურ სტატისტიკას (მოწყობილობის ტიპი, მუშაობის სიჩქარე), ვიდეოს კი არა.",
    ],
  },
  {
    title: "რას ვინახავთ",
    items: [
      "ანგარიში: ელ. ფოსტა, მომხმარებლის სახელი და რეგიონი. პაროლი ინახება დაშიფრული სახით.",
      "თუ Google-ით შედიხარ: შენი Google ანგარიშის სახელი, ელ. ფოსტა და პროფილის ფოტოს ბმული. სხვა მონაცემებზე წვდომას არ ვითხოვთ.",
      "შედეგები: ვარჯიშები, ბრძოლები, ქულები და შეცდომის შეტყობინებები, რომლებსაც თავად აგზავნი.",
      "დათვლის სტატისტიკა სახელის გარეშე: რამდენი აჯიმანია არ ჩაითვალა და რატომ, და ტელეფონის დახრის კუთხე. მხოლოდ რიცხვები, ვიდეო არა.",
      "Cookies მხოლოდ იმისთვის, რომ სისტემაში დარჩე. რეკლამას და სარეკლამო თვალთვალს არ ვიყენებთ.",
    ],
  },
  {
    title: "რაში ვიყენებთ",
    items: [
      "შესასვლელად, ქულების დასათვლელად, მოწინააღმდეგის მოსაძებნად და აპის გასაუმჯობესებლად.",
      "შენი სახელი, რეგიონი და რეგისტრაციის თარიღი საჯაროა. მოწინააღმდეგე ბრძოლისას შენს ქულასაც ხედავს. ელ. ფოსტა საჯარო არ არის.",
      "მონაცემებს არ ვყიდით. მათ ჩვენთვის ინახავს Supabase, საიტს კი უშვებს Vercel.",
    ],
  },
  {
    title: "წაშლა",
    items: ["მოგვწერე ქვემოთ მითითებულ ელ. ფოსტაზე და წავშლით შენს ანგარიშსა და მონაცემებს."],
  },
];

const EN: Section[] = [
  {
    title: "Camera",
    items: [
      "Camera video is processed only on your device. We never record, store or send it.",
      "We use Google MediaPipe to detect movement. It sends Google technical statistics (device type, performance), not video.",
    ],
  },
  {
    title: "What we store",
    items: [
      "Account: your email, username and region. Passwords are stored hashed.",
      "If you sign in with Google: your Google account name, email and profile photo link. We ask for access to nothing else.",
      "Results: workouts, battles, scores, and any error reports you choose to send.",
      "Counting statistics without your name: how many push-ups were not counted and why, and the phone's angle. Numbers only, no video.",
      "Cookies only to keep you signed in. We use no ads and no ad tracking.",
    ],
  },
  {
    title: "How we use it",
    items: [
      "To sign you in, count scores, find opponents and improve the app.",
      "Your username, region and sign-up date are public. Opponents also see your score during a battle. Your email is not public.",
      "We do not sell your data. Supabase stores it for us, and Vercel hosts the site.",
    ],
  },
  {
    title: "Deletion",
    items: ["Write to the email below and we will delete your account and data."],
  },
];

function Policy({ lang, title, sections }: { lang: string; title: string; sections: Section[] }) {
  return (
    <section lang={lang} className="card flex flex-col gap-5 p-5">
      <h2 className="text-xl font-black">{title}</h2>
      {sections.map((s) => (
        <div key={s.title}>
          <h3 className="font-bold">{s.title}</h3>
          <ul className="mt-1.5 flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted">
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-5 pb-12 pt-6">
      <Link href="/">
        <BrandLockup size={28} textClass="text-lg" />
      </Link>
      <Policy lang="ka" title="კონფიდენციალურობის პოლიტიკა" sections={KA} />
      <Policy lang="en" title="Privacy policy" sections={EN} />
      <p className="text-center text-sm text-muted">
        კონტაქტი / Contact:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-semibold text-foreground underline">
          {CONTACT_EMAIL}
        </a>
        <br />
        განახლდა / Updated: 2026-12-07
      </p>
    </main>
  );
}
