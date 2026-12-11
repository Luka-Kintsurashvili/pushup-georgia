"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { clockOffsetMs, matchApi, opponentOf, type Match } from "@/lib/match";
import { isRegionCape } from "@/lib/character";
import { finishBattle, parseDayLimit, startBattle, type Saved } from "@/lib/battle";
import { makeGhost, type Ghost } from "@/lib/ghost";
import { parseLook, savedLook, type Look } from "@/lib/look";

export type QueueState = "idle" | "searching" | "matched" | "error";

const SEARCH_EVERY_MS = 2000;
/** Ask the server for the opponent's score when no news is newer than this. */
const POLL_AFTER_MS = 1500;
/** The server never accepts more than this in one battle (match_rep_cap). */
const MAX_REPS = 46;

/**
 * Real 1v1 matchmaking. While searching it calls find_match every ~2s (that
 * call is also the "I'm still here" heartbeat). Once paired the two phones
 * send each other their reps directly (broadcast, so the database does nothing;
 * following the row with postgres_changes was half of its work), and once what
 * their characters look like. That is only
 * for the screen: reps are also reported to the server, which decides the
 * result, and it polls when there was no news for a while. If nobody turns up,
 * playGhost() swaps in a made-up opponent that behaves like a real match.
 */
export function useMatch() {
  const [supabase] = useState(() => createClient());
  const [queue, setQueue] = useState<QueueState>("idle");
  const [match, setMatch] = useState<Match | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [searchStartedAt, setSearchStartedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [theirLook, setTheirLook] = useState<Look | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const joinedRef = useRef(false);
  /** When to ask the server next (local clock). Any news moves it forward. */
  const nextPollAt = useRef(0);
  const matchIdRef = useRef<string | null>(null);
  const queueRef = useRef<QueueState>("idle");
  /** Swapping to a made-up opponent: stop asking for real ones. */
  const leavingRef = useRef(false);
  const ghostBattle = useRef<Promise<string | null> | null>(null);
  const reportState = useRef<{ inflight: boolean; want: number; sent: number }>({ inflight: false, want: 0, sent: 0 });

  const setQueueBoth = (q: QueueState) => {
    queueRef.current = q;
    setQueue(q);
  };

  const apply = useCallback((m: Match) => {
    setMatch((prev) => {
      // Keep the newest view; reps only ever go up, so never step backwards.
      if (prev && prev.id === m.id) {
        if (m.status === "finished") return m; // The server has the last word.
        if (prev.status === "finished") return prev; // A slow answer from before the end.
        return { ...m, a_reps: Math.max(prev.a_reps, m.a_reps), b_reps: Math.max(prev.b_reps, m.b_reps) };
      }
      return m;
    });
  }, []);

  const stopFollowing = useCallback(() => {
    if (pollTimer.current) clearInterval(pollTimer.current);
    pollTimer.current = null;
    if (channelRef.current) supabase.removeChannel(channelRef.current);
    channelRef.current = null;
    joinedRef.current = false;
  }, [supabase]);

  /** Tell the opponent's phone. Never waits and may get lost: the server has it too. */
  const tell = useCallback((event: "reps" | "done" | "look", payload: object = {}) => {
    if (joinedRef.current) channelRef.current?.send({ type: "broadcast", event, payload }).catch(() => {});
  }, []);

  const stopSearching = useCallback(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = null;
  }, []);

  const follow = useCallback(
    (m: Match) => {
      stopFollowing();
      matchIdRef.current = m.id;
      // Nothing can change before the battle starts.
      const untilStart = m.starts_at ? new Date(m.starts_at).getTime() - new Date(m.server_now).getTime() : 0;
      nextPollAt.current = Date.now() + Math.max(0, untilStart) + POLL_AFTER_MS;
      const theirs = m.side === "a" ? "b_reps" : "a_reps";
      const channel = supabase
        .channel(`duel-${m.id}`)
        .on("broadcast", { event: "reps" }, ({ payload }) => {
          const reps = payload?.reps;
          if (!Number.isInteger(reps) || reps < 0 || reps > MAX_REPS) return;
          nextPollAt.current = Math.max(nextPollAt.current, Date.now() + POLL_AFTER_MS);
          setMatch((prev) => (prev?.id === m.id && prev.status === "matched" && prev[theirs] < reps ? { ...prev, [theirs]: reps } : prev));
        })
        // Whoever joins last asks; the other one has missed nothing then.
        .on("broadcast", { event: "look" }, ({ payload }) => {
          const look = parseLook(payload);
          // A bought cape only shows once the server says this opponent really owns it.
          if (look && isRegionCape(look.cape)) {
            setTheirLook({ ...look, cape: "plain" });
            const who = opponentOf(m).user;
            if (who)
              supabase.rpc("owned_capes", { p_user: who }).then(({ data }) => {
                if (Array.isArray(data) && data.includes(look.cape)) setTheirLook(look);
              });
          } else if (look) setTheirLook(look);
          if (payload?.ask === true) tell("look", savedLook());
        })
        // They saved their final score: the result may be ready.
        .on("broadcast", { event: "done" }, () => {
          nextPollAt.current = 0;
        });
      channelRef.current = channel;
      channel.subscribe((status) => {
        if (channelRef.current !== channel) return;
        joinedRef.current = status === "SUBSCRIBED";
        if (joinedRef.current) tell("look", { ...savedLook(), ask: true });
      });
      pollTimer.current = setInterval(async () => {
        if (!matchIdRef.current || Date.now() < nextPollAt.current) return;
        nextPollAt.current = Date.now() + POLL_AFTER_MS;
        try {
          const { match: fresh } = await matchApi.get(supabase, matchIdRef.current);
          apply(fresh);
          if (fresh.status === "finished" || fresh.status === "cancelled") stopFollowing();
        } catch {
          // Transient network error: the next poll will retry.
        }
      }, 200);
    },
    [apply, stopFollowing, supabase, tell]
  );

  const search = useCallback(() => {
    stopSearching();
    stopFollowing();
    setError(null);
    setMatch(null);
    setGhost(null);
    setTheirLook(null);
    leavingRef.current = false;
    matchIdRef.current = null;
    reportState.current = { inflight: false, want: 0, sent: 0 };
    setSearchStartedAt(Date.now());
    setQueueBoth("searching");

    const tick = async () => {
      if (queueRef.current !== "searching") return;
      try {
        const { match: m, sentAt, receivedAt } = await matchApi.find(supabase);
        if (queueRef.current !== "searching") return;
        setOffsetMs(clockOffsetMs(m, sentAt, receivedAt));
        setMatch(m);
        if (m.status === "matched") {
          setQueueBoth("matched");
          follow(m);
          return;
        }
        if (leavingRef.current) return;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        if (leavingRef.current) return;
      }
      // A little jitter so two searching phones don't keep colliding.
      searchTimer.current = setTimeout(tick, SEARCH_EVERY_MS + Math.random() * 500);
    };
    tick();
  }, [follow, stopFollowing, stopSearching, supabase]);

  const cancel = useCallback(async () => {
    const wasSearching = queueRef.current === "searching";
    stopSearching();
    stopFollowing();
    setQueueBoth("idle");
    setMatch(null);
    setGhost(null);
    matchIdRef.current = null;
    if (wasSearching) {
      try {
        await matchApi.cancel(supabase);
      } catch {
        // Not fatal: a stale waiting row stops being matched after ~12s.
      }
    }
  }, [stopFollowing, stopSearching, supabase]);

  /** Nobody came: leave the queue and fight a made-up opponent instead. */
  const playGhost = useCallback(
    async (myRegion: string, waitingId: string | null) => {
      if (queueRef.current !== "searching" || leavingRef.current) return;
      leavingRef.current = true;
      stopSearching();
      try {
        await matchApi.cancel(supabase);
        // A real player may have joined just before we left the queue. They come first.
        if (waitingId) {
          const { match: m, sentAt, receivedAt } = await matchApi.get(supabase, waitingId);
          if (m.status === "matched" && queueRef.current === "searching") {
            setOffsetMs(clockOffsetMs(m, sentAt, receivedAt));
            setMatch(m);
            setQueueBoth("matched");
            follow(m);
            return;
          }
        }
      } catch {
        // Not fatal: a stale waiting row stops being matched after ~12s.
      }
      if (queueRef.current !== "searching") return; // Cancelled while we asked.
      const g = makeGhost(myRegion);
      ghostBattle.current = startBattle();
      setOffsetMs(0);
      setGhost(g);
      setTheirLook(g.look);
      setMatch(g.match);
      setQueueBoth("matched");
    },
    [follow, stopSearching, supabase]
  );

  // The made-up opponent's push-ups, on the same clock as the battle.
  useEffect(() => {
    if (!ghost) return;
    const start = new Date(ghost.match.starts_at!).getTime();
    const t = setInterval(() => {
      const done = ghost.repAtMs.filter((ms) => start + ms <= Date.now()).length;
      setMatch((prev) => (prev?.id === "ghost" && prev.b_reps < done ? { ...prev, b_reps: done } : prev));
      if (done === ghost.repAtMs.length) clearInterval(t);
    }, 50);
    return () => clearInterval(t);
  }, [ghost]);

  /** Send my rep count; only the newest number matters, so calls coalesce. */
  const reportReps = useCallback(
    async (reps: number) => {
      const id = matchIdRef.current;
      const st = reportState.current;
      st.want = Math.max(st.want, reps);
      tell("reps", { reps });
      if (!id || st.inflight) return;
      st.inflight = true;
      try {
        while (st.sent < st.want) {
          const n = st.want;
          const { match: m } = await matchApi.report(supabase, id, n);
          st.sent = n;
          nextPollAt.current = Date.now() + POLL_AFTER_MS;
          apply(m);
        }
      } catch {
        // Ignore; the final finish_match call carries the full count anyway.
      } finally {
        st.inflight = false;
      }
    },
    [apply, supabase, tell]
  );

  const finish = useCallback(
    async (reps: number, repMs: number[]): Promise<Saved> => {
      if (ghost) {
        const theirs = ghost.repAtMs.length;
        const over: Match = {
          ...ghost.match,
          status: "finished",
          a_reps: reps,
          b_reps: theirs,
          a_done: true,
          b_done: true,
          winner: reps > theirs ? "me" : reps < theirs ? "ghost" : null,
        };
        setMatch(over);
        // Only the player's own push-ups are saved.
        return finishBattle(ghostBattle.current, reps, repMs, {
          kind: "ghost",
          reps: theirs,
          name: ghost.match.b_name,
          region: ghost.match.b_region,
        });
      }
      const id = matchIdRef.current;
      if (!id) return { status: "error", dayLimit: null };
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const { match: m } = await matchApi.finish(supabase, id, reps, repMs);
          apply(m);
          tell("done");
          return { status: m.counted === false ? "uncounted" : "saved", dayLimit: parseDayLimit(m.day_limit) };
        } catch {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
      return { status: "error", dayLimit: null };
    },
    [apply, ghost, supabase, tell]
  );

  // Leave the queue if the page closes mid-search.
  useEffect(() => {
    return () => {
      stopSearching();
      stopFollowing();
      if (queueRef.current === "searching") matchApi.cancel(supabase).catch(() => {});
    };
  }, [stopFollowing, stopSearching, supabase]);

  return { queue, match, offsetMs, searchStartedAt, error, ghost, theirLook, search, cancel, playGhost, reportReps, finish };
}
