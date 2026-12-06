export type AuthFormState = {
  error?: string;
  info?: string;
  /** Echoed back so the form keeps what the user typed after a failed attempt. */
  values?: { email?: string; username?: string; region?: string };
};

/** Supabase auth messages → short bilingual messages a player can act on. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "ელ. ფოსტა ან პაროლი არასწორია · Wrong email or password";
  if (m.includes("email not confirmed")) return "დაადასტურე ელ. ფოსტა (შეამოწმე inbox) · Confirm your email first";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "ეს ელ. ფოსტა უკვე რეგისტრირებულია — შედი სისტემაში · Email already registered, log in instead";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "პაროლი მინიმუმ 6 სიმბოლო · Password must be at least 6 characters";
  if (m.includes("rate limit") || m.includes("too many"))
    return "ძალიან ბევრი მცდელობა — სცადე ცოტა ხანში · Too many attempts, try again shortly";
  if (m.includes("invalid") && m.includes("email")) return "ელ. ფოსტა არასწორია · Invalid email";
  if (m.includes("fetch") || m.includes("network")) return "კავშირის შეცდომა — სცადე ისევ · Connection problem, try again";
  return message;
}
