/** What my_challenges() returns (see migration 20261208220000_challenges.sql). Dates are Georgian days. */
export type Challenges = {
  day: string;
  fire: {
    starts_on: string;
    ends_on: string;
    /** Push-ups today. */
    today: number;
    /** Days in a row with FIRE_REPS or more. */
    run: number;
    won: boolean;
  } | null;
  cosmos: {
    starts_on: string;
    ends_on: string;
    /** The winners were checked by hand, so the capes are given. */
    confirmed: boolean;
    mine: number;
    place: number | null;
    won: boolean;
    /** First place in the player's region. Null until someone there plays. */
    leader: { name: string; reps: number } | null;
  } | null;
};

/** The same numbers as in the database function. */
export const FIRE_REPS = 50;
export const FIRE_DAYS = 7;

/** "YYYY-MM-DD" strings sort like dates. */
export function phase(day: string, c: { starts_on: string; ends_on: string }): "soon" | "on" | "over" {
  return day < c.starts_on ? "soon" : day > c.ends_on ? "over" : "on";
}
