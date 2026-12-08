import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import OpenInBrowser from "@/components/OpenInBrowser";
import { SignupForm } from "@/components/AuthForms";

export const metadata: Metadata = {
  title: "რეგისტრაცია",
  description: "აირჩიე შენი რეგიონი და იბრძოლე მისთვის. ყოველი აჯიმანია ქულაა.",
  alternates: { canonical: "/signup" },
  robots: { index: false }, // Only the home page should come up in Google.
};

export default function SignupPage() {
  return (
    <AuthShell
      title="რეგისტრაცია"
      subtitle="Pick your side. Every rep counts for your region."
      footer={
        <>
          უკვე გაქვთ ანგარიში?{" "}
          <a href="/login" className="font-bold text-foreground underline decoration-accent underline-offset-4">
            შესვლა
          </a>
        </>
      }
    >
      <OpenInBrowser path="/signup" className="mb-4" />
      <SignupForm />
    </AuthShell>
  );
}
