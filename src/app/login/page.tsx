import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import OpenInBrowser from "@/components/OpenInBrowser";
import { LoginForm } from "@/components/AuthForms";

export const metadata: Metadata = {
  title: "შესვლა",
  description: "შედი აიზიდეში და გააგრძელე ბრძოლა შენი რეგიონისთვის.",
  alternates: { canonical: "/login" },
  robots: { index: false }, // Only the home page should come up in Google.
};

export default function LoginPage() {
  return (
    <AuthShell
      title="შესვლა"
      subtitle="Welcome back — your region needs you."
      footer={
        <>
          არ გაქვთ ანგარიში?{" "}
          <a href="/signup" className="font-bold text-foreground underline decoration-accent underline-offset-4">
            რეგისტრაცია
          </a>
        </>
      }
    >
      <OpenInBrowser path="/login" className="mb-4" />
      <LoginForm />
    </AuthShell>
  );
}
