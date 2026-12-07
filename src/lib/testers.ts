/** Accounts that get unfinished features first. Profile ids, never emails: this file is in the repo. */
const TESTER_IDS = ["6b8d4749-3e14-4553-acc8-c3768b76b4c3"];

export const isTester = (userId: string) => TESTER_IDS.includes(userId);
