"use client";

import { useEffect } from "react";
import { prefetchPoseModel } from "@/lib/pose/poseModel";

/** Starts downloading what a battle needs, once the page itself has had time to load. */
export default function PreloadBattle() {
  useEffect(() => {
    const t = setTimeout(prefetchPoseModel, 1000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
