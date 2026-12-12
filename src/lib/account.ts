import type { User } from "@supabase/supabase-js";

/** Players who signed up with email have a password; Google-only players don't. */
export function hasPassword(user: User): boolean {
  return (user.identities ?? []).some((i) => i.provider === "email");
}
