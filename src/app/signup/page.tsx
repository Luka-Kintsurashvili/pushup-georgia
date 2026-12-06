import AuthShell from "@/components/AuthShell";
import { SignupForm } from "@/components/AuthForms";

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
      <SignupForm />
    </AuthShell>
  );
}
