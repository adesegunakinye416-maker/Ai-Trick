import React, { useEffect, useRef, useState } from 'react';

type VideoPriority = 'high' | 'normal' | 'low';

interface DecoderRequest {
  id: number;
  priority: VideoPriority;
  notify: (granted: boolean) => void;
}

const PRIORITY_RANK: Record<VideoPriority, number> = {
  high: 3,
  normal: 2,
  low: 1,
};

let nextRequestId = 1;
const activeRequests = new Map<number, DecoderRequest>();
const grantedIds = new Set<number>();

function isConstrainedNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!conn) return false;
  return Boolean(
    conn.saveData ||
      conn.effectiveType === 'slow-2g' ||
      conn.effectiveType === '2g'
  );
}

function getMaxConcurrentDecoders(): number {
  if (typeof window === 'undefined') return 2;
  if (isConstrainedNetwork()) return 1;
  // Strictly cap active hardware video decoders so scrolling stays silky-smooth
  // and mobile devices never download multiple HD video streams simultaneously.
  return window.innerWidth < 768 ? 2 : 3;
}

function rebalanceDecoderPool() {
  const maxAllowed = getMaxConcurrentDecoders();
  const ordered = Array.from(activeRequests.values()).sort((a, b) => {
    const rankDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
    if (rankDiff !== 0) return rankDiff;
    // Prefer already-granted slots to avoid thrashing between equally visible cards
    const aGranted = grantedIds.has(a.id) ? 1 : 0;
    const bGranted = grantedIds.has(b.id) ? 1 : 0;
    if (aGranted !== bGranted) return bGranted - aGranted;
    return a.id - b.id;
  });

  const nextGranted = new Set<number>();
  for (let i = 0; i < ordered.length && nextGranted.size < maxAllowed; i += 1) {
    nextGranted.add(ordered[i].id);
  }

  ordered.forEach((req) => {
    const wasGranted = grantedIds.has(req.id);
    const shouldBeGranted = nextGranted.has(req.id);
    if (wasGranted !== shouldBeGranted) {
      if (shouldBeGranted) {
        grantedIds.add(req.id);
      } else {
        grantedIds.delete(req.id);
      }
      req.notify(shouldBeGranted);
    }
  });
}

function registerDecoderRequest(
  priority: VideoPriority,
  notify: (granted: boolean) => void
): () => void {
  const id = nextRequestId++;
  activeRequests.set(id, { id, priority, notify });
  rebalanceDecoderPool();

  return () => {
    activeRequests.delete(id);
    grantedIds.delete(id);
    rebalanceDecoderPool();
  };
}

/**
 * Responsive breakpoint hook so mobile & desktop layouts do not mount duplicate
 * hidden DOM trees with duplicate video/image requests.
 */
export function useMediaQuery(query: string, defaultMatches = false): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return defaultMatches;
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(query);
    const handleChange = () => setMatches(mql.matches);
    handleChange();

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, [query]);

  return matches;
}

export interface ViewportVideoProps {
  src: string;
  posterUrl?: string;
  posterSrcSet?: string;
  posterSizes?: string;
  alt?: string;
  className?: string;
  mediaClassName?: string;
  muted?: boolean;
  preferUnmuted?: boolean;
  loop?: boolean;
  controls?: boolean;
  autoPlay?: boolean;
  disabled?: boolean;
  priority?: VideoPriority;
  rootMargin?: string;
  videoRef?: React.MutableRefObject<HTMLVideoElement | null>;
  onSoundStateChange?: (state: {
    isMuted: boolean;
    needsInteraction: boolean;
  }) => void;
  onNaturalRatio?: (ratioCss: string, ratioNum: number) => void;
  onError?: () => void;
}

/**
 * Memory-safe, viewport-gated video player:
 * 1. Always renders a lightweight WebP/AVIF poster <img> underneath so cards look crisp instantly.
 * 2. Uses IntersectionObserver + document.visibilityState + a strict global decoder budget
 *    (max 2 active <video> decoders on mobile, 3 on desktop) to prevent bandwidth/GPU spikes.
 * 3. Supports sound-first autoplay (`preferUnmuted`) with automatic muted playback fallback
 *    and immediate first-gesture unmute when browser autoplay policy restricts initial audio.
 * 4. Explicitly releases the browser media decoder when scrolled out of view or unmounted.
 */
export const ViewportVideo: React.FC<ViewportVideoProps> = React.memo(({
  src,
  posterUrl,
  posterSrcSet,
  posterSizes,
  alt = '',
  className = 'absolute inset-0 h-full w-full',
  mediaClassName = 'h-full w-full object-cover object-center',
  muted = true,
  preferUnmuted = false,
  loop = true,
  controls = false,
  autoPlay = true,
  disabled = false,
  priority = 'normal',
  rootMargin = '60px 40px 60px 40px',
  videoRef,
  onSoundStateChange,
  onNaturalRatio,
  onError,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const onSoundStateChangeRef = useRef(onSoundStateChange);
  onSoundStateChangeRef.current = onSoundStateChange;
  const preferUnmutedRef = useRef(preferUnmuted);
  preferUnmutedRef.current = preferUnmuted;
  const mutedPropRef = useRef(muted);
  mutedPropRef.current = muted;

  const [inViewport, setInViewport] = useState(priority === 'high');
  const [isDocumentVisible, setIsDocumentVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  const [hasDecoderSlot, setHasDecoderSlot] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  // For hero high-priority videos without sound-on-entry, defer downloading the multi-MB
  // video stream until first visitor interaction or after initial LCP paint settles.
  // When preferUnmuted is enabled, arm immediately so sound starts as visitors enter.
  const shouldDeferInitialVideo = Boolean(
    priority === 'high' && posterUrl && !posterFailed && !preferUnmuted
  );
  const [videoPlaybackArmed, setVideoPlaybackArmed] = useState(
    () => !shouldDeferInitialVideo
  );

  useEffect(() => {
    setVideoReady(false);
    setPosterFailed(false);
  }, [src, posterUrl]);

  useEffect(() => {
    if (!shouldDeferInitialVideo) {
      setVideoPlaybackArmed(true);
      return;
    }
    if (videoPlaybackArmed) return;

    let done = false;
    const arm = () => {
      if (done) return;
      done = true;
      setVideoPlaybackArmed(true);
    };

    const fallbackTimer = window.setTimeout(arm, 4500);
    const interactionEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'scroll',
      'keydown',
    ];
    interactionEvents.forEach((evt) =>
      window.addEventListener(evt, arm, { passive: true, once: true })
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      interactionEvents.forEach((evt) => window.removeEventListener(evt, arm));
    };
  }, [shouldDeferInitialVideo, videoPlaybackArmed]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsDocumentVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInViewport(entry.isIntersecting);
        }
      },
      {
        threshold: 0.01,
        rootMargin,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin]);

  // Avoid downloading decorative background videos on constrained Save-Data / 2G networks
  const suppressBackgroundVideoOnSlowNetwork =
    !controls && priority !== 'high' && isConstrainedNetwork();

  const wantsDecoder = Boolean(
    src &&
      videoPlaybackArmed &&
      inViewport &&
      isDocumentVisible &&
      !disabled &&
      !suppressBackgroundVideoOnSlowNetwork
  );

  useEffect(() => {
    if (!wantsDecoder) {
      setHasDecoderSlot(false);
      setVideoReady(false);
      return;
    }

    const release = registerDecoderRequest(priority, (granted) => {
      setHasDecoderSlot(granted);
      if (!granted) {
        setVideoReady(false);
      }
    });

    return () => {
      release();
      setHasDecoderSlot(false);
      setVideoReady(false);
    };
  }, [wantsDecoder, priority]);

  const shouldMountVideo = wantsDecoder && hasDecoderSlot;

  // Mount / teardown video playback cleanly without reloading when only mute/sound props change
  useEffect(() => {
    const el = internalVideoRef.current;
    if (!shouldMountVideo || !el) {
      return;
    }

    if (autoPlay && !preferUnmutedRef.current) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore browser autoplay policy rejections safely
        });
      }
    }

    return () => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore cleanup errors on detached nodes
      }
    };
  }, [shouldMountVideo, src, autoPlay]);

  // Synchronize muted state & sound-first autoplay + first-gesture unlock without unloading src
  useEffect(() => {
    const el = internalVideoRef.current;
    if (!shouldMountVideo || !el) {
      return;
    }

    let cancelled = false;
    let gestureListenersAttached = false;

    const detachGestureUnlock = () => {
      if (!gestureListenersAttached) return;
      gestureListenersAttached = false;
      window.removeEventListener('click', handleFirstUserGesture, true);
      window.removeEventListener('touchend', handleFirstUserGesture, true);
      window.removeEventListener('keydown', handleFirstUserGesture, true);
    };

    function handleFirstUserGesture(event: Event) {
      if (cancelled || !el) return;
      const target = event.target as Element | null;
      // Let dedicated sound-toggle buttons handle their own mute/unmute state cleanly
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest('[data-sound-toggle="true"]')
      ) {
        return;
      }
      if (!preferUnmutedRef.current || mutedPropRef.current || !el.muted) {
        detachGestureUnlock();
        return;
      }
      el.muted = false;
      el.volume = 1;
      const unlockPromise = el.play();
      if (unlockPromise && typeof unlockPromise.then === 'function') {
        unlockPromise
          .then(() => {
            if (cancelled) return;
            const actuallyMuted = el.muted;
            onSoundStateChangeRef.current?.({
              isMuted: actuallyMuted,
              needsInteraction: actuallyMuted,
            });
            if (!actuallyMuted) {
              detachGestureUnlock();
            }
          })
          .catch(() => {
            // Keep video smoothly playing muted until a trusted activation gesture succeeds
            el.muted = true;
            el.play().catch(() => {});
          });
      } else {
        onSoundStateChangeRef.current?.({
          isMuted: el.muted,
          needsInteraction: el.muted,
        });
        if (!el.muted) {
          detachGestureUnlock();
        }
      }
    }

    const attachGestureUnlock = () => {
      if (gestureListenersAttached || cancelled) return;
      gestureListenersAttached = true;
      window.addEventListener('click', handleFirstUserGesture, true);
      window.addEventListener('touchend', handleFirstUserGesture, true);
      window.addEventListener('keydown', handleFirstUserGesture, true);
    };

    const wantsSound = Boolean(!muted && (preferUnmuted || !autoPlay));
    if (wantsSound || !muted) {
      el.muted = false;
      el.volume = 1;
      if (autoPlay) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (cancelled) return;
              const isStillMuted = el.muted;
              onSoundStateChangeRef.current?.({
                isMuted: isStillMuted,
                needsInteraction: isStillMuted,
              });
              if (isStillMuted && preferUnmuted) {
                attachGestureUnlock();
              }
            })
            .catch(() => {
              if (cancelled) return;
              // Browser autoplay policy blocked initial sound: keep video playing visually muted
              // and immediately turn on sound on the visitor's next click, tap, or keypress.
              el.muted = true;
              onSoundStateChangeRef.current?.({
                isMuted: true,
                needsInteraction: true,
              });
              el.play().catch(() => {});
              if (preferUnmuted) {
                attachGestureUnlock();
              }
            });
        } else {
          onSoundStateChangeRef.current?.({
            isMuted: el.muted,
            needsInteraction: el.muted,
          });
        }
      } else {
        onSoundStateChangeRef.current?.({
          isMuted: el.muted,
          needsInteraction: false,
        });
      }
    } else {
      el.muted = true;
      onSoundStateChangeRef.current?.({
        isMuted: true,
        needsInteraction: false,
      });
      if (autoPlay && el.paused) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    }

    return () => {
      cancelled = true;
      detachGestureUnlock();
    };
  }, [shouldMountVideo, src, muted, preferUnmuted, autoPlay]);

  const assignVideoRef = (node: HTMLVideoElement | null) => {
    internalVideoRef.current = node;
    if (videoRef) {
      videoRef.current = node;
    }
  };

  const isHighPriority = priority === 'high';

  return (
    <div ref={containerRef} className={`${className} overflow-hidden`}>
      {/* Instant zero-decoder Cloudinary WebP/AVIF poster backdrop */}
      {posterUrl && !posterFailed && (
        <img
          src={posterUrl}
          srcSet={posterSrcSet}
          sizes={posterSizes}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={isHighPriority ? 'eager' : 'lazy'}
          fetchPriority={isHighPriority ? 'high' : 'low'}
          decoding={isHighPriority ? 'sync' : 'async'}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              onNaturalRatio?.(
                `${img.naturalWidth} / ${img.naturalHeight}`,
                img.naturalWidth / img.naturalHeight
              );
            }
          }}
          onError={() => setPosterFailed(true)}
          className={`absolute inset-0 ${mediaClassName}`}
        />
      )}

      {shouldMountVideo && (
        <video
          ref={assignVideoRef}
          src={src}
          poster={posterUrl && !posterFailed ? posterUrl : undefined}
          muted={muted}
          loop={loop}
          controls={controls}
          autoPlay={autoPlay}
          playsInline
          preload={preferUnmuted ? 'auto' : isHighPriority ? 'metadata' : 'none'}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (vid.videoWidth > 0 && vid.videoHeight > 0) {
              onNaturalRatio?.(
                `${vid.videoWidth} / ${vid.videoHeight}`,
                vid.videoWidth / vid.videoHeight
              );
            }
          }}
          onLoadedData={() => setVideoReady(true)}
          onPlaying={() => setVideoReady(true)}
          onVolumeChange={(e) => {
            const target = e.currentTarget;
            onSoundStateChangeRef.current?.({
              isMuted: target.muted,
              needsInteraction: target.muted && preferUnmutedRef.current && !mutedPropRef.current,
            });
          }}
          onError={() => {
            setVideoReady(false);
            if (onError) onError();
          }}
          className={`relative z-[1] ${mediaClassName} transition-opacity duration-300 ${
            videoReady || !posterUrl || posterFailed || controls
              ? 'opacity-100'
              : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
});

ViewportVideo.displayName = 'ViewportVideo';
