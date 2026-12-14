"use client";

import { useRef, useState } from "react";
import { Play, Volume2 } from "lucide-react";

/**
 * The landing-page video player, VSL-style: starts automatically with the
 * sound off (browsers allow nothing else), and one tap restarts it from the
 * beginning with sound on. Native controls appear only after that first tap,
 * so the initial frame stays clean.
 */
export function VslPlayer({ src, poster }: { src: string; poster?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [unmuted, setUnmuted] = useState(false);

  function unmute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.currentTime = 0;
    void v.play();
    setUnmuted(true);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)]">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay
        muted
        playsInline
        preload="metadata"
        controls={unmuted}
        className="block h-auto w-full"
        aria-label="A short video explaining the Voltara growth plan"
      >
        Your browser can&apos;t play this video.
      </video>

      {!unmuted ? (
        <button
          type="button"
          onClick={unmute}
          className="absolute inset-0 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/0"
          aria-label="Play with sound"
        >
          <span className="inline-flex items-center gap-2.5 rounded-full bg-bg/85 px-5 py-3 text-sm font-semibold text-fg shadow-lg backdrop-blur-sm transition-transform duration-200 hover:scale-105">
            <Volume2 className="h-4.5 w-4.5 text-brand-teal" />
            Tap to unmute
            <Play className="h-4 w-4 text-brand-teal" />
          </span>
        </button>
      ) : null}
    </div>
  );
}
