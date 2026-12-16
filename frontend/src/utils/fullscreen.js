import { useState, useEffect, useCallback } from 'react';

export function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

/**
 * Manage native Fullscreen API with automatic CSS-fullscreen fallback
 * (for mobile/iOS browsers or webviews that restrict element fullscreen).
 */
export function useFullscreen(targetRef = null) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const syncState = useCallback(() => {
    const activeEl = getFullscreenElement();
    if (targetRef) {
      setIsFullscreen(Boolean(activeEl && activeEl === targetRef.current));
    } else {
      setIsFullscreen(Boolean(activeEl && activeEl === document.documentElement));
    }
  }, [targetRef]);

  useEffect(() => {
    const events = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'];
    events.forEach((evt) => document.addEventListener(evt, syncState));
    return () => {
      events.forEach((evt) => document.removeEventListener(evt, syncState));
    };
  }, [syncState]);

  const enterFullscreen = useCallback(async () => {
    const el = targetRef ? targetRef.current : document.documentElement;
    if (!el) return;

    const req =
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen;

    if (req) {
      try {
        await req.call(el);
        return;
      } catch {
        // Fall through to CSS fullscreen fallback
      }
    }
    setIsFullscreen(true);
  }, [targetRef]);

  const exitFullscreen = useCallback(async () => {
    const activeEl = getFullscreenElement();
    const exit =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;

    if (activeEl && exit) {
      try {
        await exit.call(document);
      } catch {
        // Ignore and clear state below
      }
    }
    setIsFullscreen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Allow Escape key to exit CSS fallback fullscreen when native fullscreen is not active
  useEffect(() => {
    if (!isFullscreen || getFullscreenElement()) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  return { isFullscreen, enterFullscreen, exitFullscreen, toggleFullscreen };
}
