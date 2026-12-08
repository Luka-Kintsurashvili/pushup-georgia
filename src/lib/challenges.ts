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
};

/** The same numbers as in the database function. */
export const FIRE_REPS = 200;
export const FIRE_DAYS = 7;
