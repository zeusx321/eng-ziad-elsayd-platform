"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Play, Lock, Clock, ExternalLink } from "lucide-react";
import { extractYouTubeId } from "@/lib/resources/youtube";
import { useActiveLearningTracker } from "@/hooks/useActiveLearningTracker";

interface YTPlayerInstance {
  destroy?: () => void;
}

interface YTWindow extends Window {
  YT?: {
    Player?: new (
      elementId: string,
      options: {
        events?: {
          onStateChange?: (event: { data: number }) => void;
        };
      }
    ) => YTPlayerInstance;
  };
  onYouTubeIframeAPIReady?: () => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const win = window as YTWindow;
  if (win.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface LessonVideoPlayerProps {
  title: string;
  subtitle: string;
  videoUrl?: string | null;
  isFreeUnit: boolean;
  hasAccess: boolean;
  isArabic: boolean;
  courseSlug: string;
  courseId?: string;
  sectionId?: string;
  lessonId?: string;
  activityType?: "explanation_video" | "solution_video";
  trackTime?: boolean;
}

export default function LessonVideoPlayer({
  title,
  subtitle,
  videoUrl,
  isFreeUnit,
  hasAccess,
  isArabic,
  courseSlug,
  courseId,
  sectionId,
  lessonId,
  activityType = "explanation_video",
  trackTime = false,
}: LessonVideoPlayerProps) {
  const isAccessible = isFreeUnit || hasAccess;
  const youtubeId = isAccessible ? extractYouTubeId(videoUrl) : null;
  const reactId = useId();
  const iframeId = `yt-player-${reactId.replace(/:/g, "")}`;
  const [isPlaying, setIsPlaying] = useState(false);

  const shouldTrack = Boolean(
    trackTime && isAccessible && youtubeId && courseId && sectionId && lessonId
  );

  useEffect(() => {
    if (!shouldTrack || !youtubeId) {
      return;
    }

    let cancelled = false;
    let player: YTPlayerInstance | null = null;

    void loadYouTubeIframeApi().then(() => {
      if (cancelled) return;
      const win = window as YTWindow;
      if (!win.YT?.Player) return;

      player = new win.YT.Player(iframeId, {
        events: {
          onStateChange: (event: { data: number }) => {
            // YouTube PlayerState.PLAYING === 1
            setIsPlaying(event.data === 1);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      setIsPlaying(false);
      player?.destroy?.();
    };
  }, [shouldTrack, youtubeId, iframeId]);

  useActiveLearningTracker({
    enabled: shouldTrack,
    courseId,
    sectionId,
    lessonId,
    activityType,
    isActive: isPlaying,
  });

  return (
    <section className="bg-[#111727] rounded-xl border border-white/10 p-4 sm:p-5 shadow-lg overflow-hidden relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Play className="w-4 h-4 fill-current" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {title}
            </h2>
            <p className="text-xs text-white/50 mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Status Indicator */}
        <div className="self-start sm:self-auto">
          {!isAccessible ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Lock className="w-3.5 h-3.5" />
              <span>{isArabic ? "مخصص للمشتركين" : "Subscribers Only"}</span>
            </span>
          ) : youtubeId ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{isArabic ? "متاح للمشاهدة" : "Available to Watch"}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white/5 text-white/60 border border-white/10">
              <Clock className="w-3.5 h-3.5" />
              <span>{isArabic ? "قيد التجهيز" : "Coming Soon"}</span>
            </span>
          )}
        </div>
      </div>

      {/* Video Container Body (Responsive 16:9) */}
      <div className="relative w-full aspect-video rounded-lg sm:rounded-xl overflow-hidden bg-[#070A11] border border-white/10 flex items-center justify-center">
        {!isAccessible ? (
          /* Locked State for Paid Lessons */
          <div className="p-5 sm:p-8 text-center flex flex-col items-center justify-center gap-3.5 max-w-md mx-auto">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shadow-lg">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white mb-1">
                {isArabic
                  ? "هذا الفيديو مخصص لطلاب الكورس المشتركين"
                  : "This video requires an active course subscription"}
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                {isArabic
                  ? "للوصول إلى جميع حصص هذه الوحدة والمنهج كاملاً، اشترك في الكورس الدراسي للمهندس زياد السيد."
                  : "To unlock all lessons in this unit and the full curriculum, enroll in Eng. Ziad El-Sayed's course."}
              </p>
            </div>
            <Link
              href={`/courses/${courseSlug}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs transition-all shadow-[0_0_20px_rgba(46,206,149,0.25)] active:scale-95"
            >
              <span>{isArabic ? "استكشف خطط الاشتراك" : "Explore Subscription Plans"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : youtubeId ? (
          /* Embedded YouTube Video */
          <iframe
            id={shouldTrack ? iframeId : undefined}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0${
              shouldTrack ? "&enablejsapi=1" : ""
            }`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          /* Coming Soon State (No video uploaded yet) */
          <div className="p-5 sm:p-8 text-center flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
            <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-primary/70">
              <Clock className="w-6 h-6 text-primary" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              {isArabic ? "الفيديو قيد الإعداد والمونتاج" : "Video Coming Soon"}
            </h3>
            <p className="text-xs text-white/60 leading-relaxed">
              {isArabic
                ? "يتم حالياً تجهيز الفيديو ومراجعته وسيتم رفعه على القناة الرسمية وإتاحته هنا فور الانتهاء منه."
                : "This video is currently being prepared and edited. It will be available here as soon as it is published on the official channel."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
