import { useEffect, useRef, useState } from 'react';


let youtubeApiPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise(resolve => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve();
    };
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-youtube-iframe-api]');
    if (existingScript) return;
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.youtubeIframeApi = 'true';
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

function getYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') return parsed.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
      if (parsed.pathname.startsWith('/embed/')) return parsed.pathname.split('/')[2] ?? null;
      if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/live/')) return parsed.pathname.split('/')[2] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function toEmbedUrl(url: string, autoplay: boolean): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const youtubeId = getYouTubeId(url);
    if (youtubeId && (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com')) {
      const params = new URLSearchParams({
        autoplay: autoplay ? '1' : '0',
        enablejsapi: '1',
        origin: window.location.origin,
        playsinline: '1',
        rel: '0',
      });
      return `https://www.youtube-nocookie.com/embed/${youtubeId}?${params.toString()}`;
    }
    if (host === 'soundcloud.com') return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=${autoplay ? 'true' : 'false'}&color=%23ec4899`;
    if (host === 'open.spotify.com') return `https://open.spotify.com/embed${parsed.pathname}`;
    if (/\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(parsed.pathname)) return url;
    return null;
  } catch {
    return null;
  }
}

interface PlayerProps {
  videoId: string;
  autoplay: boolean;
  onComplete?: () => void;
  onPlaying?: () => void;
  onDuration?: (seconds: number) => void;
}

function YTPlayerEmbed({ videoId, autoplay, onComplete, onPlaying, onDuration }: PlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const startedRef = useRef(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    startedRef.current = false;
    setError(false);
    loadYouTubeApi().then(() => {
      if (cancelled || !containerRef.current || !window.YT?.Player) return;
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        playerVars: { autoplay: autoplay ? 1 : 0, enablejsapi: 1, origin: window.location.origin, playsinline: 1, rel: 0 },
        events: {
          onReady: (event: { target: YTPlayer }) => {
            const duration = event.target.getDuration();
            if (duration > 0) onDuration?.(duration);
            if (autoplay) event.target.playVideo();
          },
          onStateChange: (event: { data: number; target: YTPlayer }) => {
            if (event.data === 1) {
              onPlaying?.();
              if (!startedRef.current) {
                startedRef.current = true;
                const duration = event.target.getDuration();
                if (duration > 0) onDuration?.(duration);
              }
            }
            if (event.data === 0) onComplete?.();
          },
          onError: () => setError(true),
        },
      });
    }).catch(() => setError(true));
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [autoplay, onComplete, onDuration, onPlaying, videoId]);

  if (error) return <EmbedFallback videoId={videoId} />;
  return <div ref={containerRef} className="w-full overflow-hidden rounded-lg" style={{ minHeight: 200, background: '#090909' }} />;
}

function EmbedFallback({ videoId }: { videoId: string }) {
  return <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-center"><p className="text-sm text-amber-200">This video does not allow embedded playback.</p><a href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-teal-300 underline">Open it on YouTube</a></div>;
}

interface EmbeddedPlayerProps {
  url: string;
  autoplay: boolean;
  onComplete?: () => void;
  onPlaying?: () => void;
  onListenStart?: () => void;
  onDuration?: (seconds: number) => void;
}

export function EmbeddedPlayer({ url, autoplay, onComplete, onPlaying, onListenStart, onDuration }: EmbeddedPlayerProps) {
  const embedUrl = toEmbedUrl(url, autoplay);
  const youtubeId = getYouTubeId(url);
  if (!embedUrl) return <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 py-2 text-xs text-pink-400 transition-colors hover:text-pink-300">Open song in new tab</a>;

  if (youtubeId) return <YTPlayerEmbed key={youtubeId} videoId={youtubeId} autoplay={autoplay} onComplete={onComplete} onPlaying={() => { onListenStart?.(); onPlaying?.(); }} onDuration={onDuration} />;

  if (embedUrl === url) {
    return <audio key={url} src={url} autoPlay={autoplay} controls className="w-full" style={{ height: 36 }} onLoadedMetadata={event => onDuration?.(event.currentTarget.duration)} onEnded={onComplete} onPlay={() => { onListenStart?.(); onPlaying?.(); }} />;
  }

  const isSoundCloud = embedUrl.includes('w.soundcloud.com');
  const isSpotify = embedUrl.includes('open.spotify.com');
  return <iframe key={embedUrl} src={embedUrl} allow="autoplay; encrypted-media; fullscreen" frameBorder="0" scrolling="no" className="w-full rounded-lg" style={{ height: isSoundCloud ? 166 : isSpotify ? 80 : 64 }} title="Audio player" />;
}
