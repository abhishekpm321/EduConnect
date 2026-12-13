
"use client";

import { useEffect, useRef, useState } from "react";
import Player from "@vimeo/player";
import api from "@/services/api";
import { AlertCircle, Loader2, X } from "lucide-react";

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface VideoPlayerProps {
  subjectId: string;
  moduleId: string;
  videoId: string;
  videoUrl: string;
  title: string;
  onClose: () => void;
  onCompleted: () => void;
}

type VideoProvider =
  | { type: "youtube"; id: string }
  | { type: "vimeo"; id: string }
  | null;

function getProvider(url: string): VideoProvider {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    if (
      hostname === "youtube.com" ||
      hostname === "www.youtube.com" ||
      hostname === "youtu.be"
    ) {
      let id = "";

      if (hostname === "youtu.be") {
        id = parsed.pathname.split("/").filter(Boolean)[0] || "";
      } else {
        id =
          parsed.searchParams.get("v") ||
          parsed.pathname.split("/").filter(Boolean).pop() ||
          "";
      }

      return id ? { type: "youtube", id } : null;
    }

    if (
      hostname === "vimeo.com" ||
      hostname === "www.vimeo.com" ||
      hostname === "player.vimeo.com"
    ) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();

      return id ? { type: "vimeo", id } : null;
    }

    return null;
  } catch {
    return null;
  }
}

export default function VideoPlayer({
  subjectId,
  moduleId,
  videoId,
  videoUrl,
  title,
  onClose,
  onCompleted,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const lastReportRef = useRef(0);
  const savingRef = useRef(false);
  const completedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const provider = getProvider(videoUrl);

  async function reportProgress(currentTime: number, force = false) {
    if (savingRef.current || completedRef.current) return;

    const now = Date.now();

    if (!force && now - lastReportRef.current < 5000) {
      return;
    }

    if (!Number.isFinite(currentTime) || currentTime < 0) {
      return;
    }

    savingRef.current = true;
    lastReportRef.current = now;

    try {
      const response = await api.patch(
        `/study-materials/student/subjects/${subjectId}/modules/${moduleId}/videos/${videoId}/progress`,
        {
          currentTime: Math.floor(currentTime),
        }
      );

      const progress = response.data.progress;

      if (progress?.isCompleted) {
        completedRef.current = true;
        onCompleted();
      }
    } catch (err: any) {
      console.error("Video progress update failed:", err);

      if (err.response?.status === 410) {
        setError(
          "Your video access has expired. Please contact your teacher."
        );
      }
    } finally {
      savingRef.current = false;
    }
  }

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;
    let youtubeInterval: ReturnType<typeof setInterval> | null = null;
    let vimeoPlayer: Player | null = null;

    const currentContainer = containerRef.current;

    async function initializeVimeo() {
      if (!provider || provider.type !== "vimeo") return;

      try {
        const vimeoId = Number(provider.id);

        if (!Number.isSafeInteger(vimeoId) || vimeoId <= 0) {
          throw new Error("Invalid Vimeo video ID");
        }

        vimeoPlayer = new Player(currentContainer, {
          id: vimeoId,
          autoplay: true,
          responsive: true,
        });

        playerRef.current = vimeoPlayer;

        await vimeoPlayer.ready();

        if (cancelled) return;

        setLoading(false);

        vimeoPlayer.on("timeupdate", (data) => {
          reportProgress(data.seconds);
        });

        vimeoPlayer.on("error", (event) => {
          console.error("Vimeo playback error:", event);
          setError("Unable to play this Vimeo video.");
        });

        vimeoPlayer.on("ended", async () => {
          const seconds = await vimeoPlayer?.getCurrentTime();

          if (typeof seconds === "number") {
            reportProgress(seconds, true);
          }
        });
      } catch (err) {
        console.error("Vimeo initialization error:", err);

        if (!cancelled) {
          setError("Unable to initialize the Vimeo player.");
          setLoading(false);
        }
      }
    }

    function initializeYouTube() {
      if (!window.YT?.Player) return;

      if (!provider || provider.type !== "youtube") return;

      try {
        playerRef.current = new window.YT.Player(currentContainer, {
          videoId: provider.id,
          playerVars: {
            autoplay: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            rel: 0,
          },
          events: {
            onReady: () => {
              if (cancelled) return;

              setLoading(false);

              youtubeInterval = setInterval(() => {
                const player = playerRef.current;

                if (
                  player &&
                  player.getPlayerState() ===
                    window.YT?.PlayerState?.PLAYING
                ) {
                  const currentTime = player.getCurrentTime();
                  reportProgress(currentTime);
                }
              }, 5000);
            },

            onStateChange: (event: any) => {
              if (
                event.data === window.YT?.PlayerState?.ENDED &&
                playerRef.current
              ) {
                reportProgress(
                  playerRef.current.getCurrentTime(),
                  true
                );
              }
            },

            onError: () => {
              setError("Unable to play this YouTube video.");
              setLoading(false);
            },
          },
        });
      } catch (err) {
        console.error("YouTube initialization error:", err);
        setError("Unable to initialize the YouTube player.");
        setLoading(false);
      }
    }

    async function initializePlayer() {
      if (!provider) {
        setError("This video URL is not supported.");
        setLoading(false);
        return;
      }

      if (provider.type === "vimeo") {
        await initializeVimeo();
        return;
      }

      if (window.YT?.Player) {
        initializeYouTube();
        return;
      }

      const existingScript = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );

      window.onYouTubeIframeAPIReady = initializeYouTube;

      if (!existingScript) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.body.appendChild(script);
      }
    }

    initializePlayer();

    return () => {
      cancelled = true;

      if (youtubeInterval) {
        clearInterval(youtubeInterval);
      }

      if (vimeoPlayer) {
        vimeoPlayer.destroy().catch(console.error);
      }

      if (playerRef.current?.destroy) {
        playerRef.current.destroy();
      }

      playerRef.current = null;
    };
  }, [videoUrl, subjectId, moduleId, videoId]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">
            {title}
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Your video progress is saved automatically.
          </p>
        </div>

        <button
          onClick={onClose}
          className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
          aria-label="Close video"
        >
          <X size={18} />
        </button>
      </div>

      <div className="relative aspect-video bg-black">
        <div ref={containerRef} className="h-full w-full" />

        {loading && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 text-white">
            <Loader2 className="animate-spin" size={30} />
            <p className="text-sm">Loading video player...</p>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 p-5 text-center text-white">
            <AlertCircle size={30} className="text-red-400" />
            <p className="text-sm">{error}</p>
          </div>
        )}
      </div>

      <div className="bg-blue-50 px-4 py-3 text-xs text-blue-800">
        Keep the video playing normally. Your watch progress is periodically
        sent to EduConnect.
      </div>
    </div>
  );
}
