"use strict";

if ("IntersectionObserver" in window && window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("story-arriving");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  document.querySelectorAll("[data-story-reveal]").forEach(section => observer.observe(section));
}

const tracksideVideo = document.querySelector(".trackside-video");
if (tracksideVideo) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const canObserve = "IntersectionObserver" in window;
  let visible = !canObserve;
  let prepared = false;
  let hls;

  function updatePlayback() {
    if (!visible || document.hidden || motion.matches) {
      tracksideVideo.pause();
      return;
    }
    tracksideVideo.muted = true;
    if (tracksideVideo.hasAttribute("src") || tracksideVideo.srcObject) {
      tracksideVideo.play().catch(() => {});
    }
  }

  function useLowResolution() {
    if (tracksideVideo.getAttribute("src") === tracksideVideo.dataset.fallback) return;
    const time = tracksideVideo.currentTime;
    hls?.destroy();
    hls = undefined;
    if (time > 0) {
      tracksideVideo.addEventListener("loadedmetadata", () => {
        tracksideVideo.currentTime = Math.min(time, tracksideVideo.duration);
      }, {once:true});
    }
    tracksideVideo.src = tracksideVideo.dataset.fallback;
    updatePlayback();
  }

  function prepareStream() {
    if (!visible || document.hidden || motion.matches || prepared) return;
    prepared = true;
    tracksideVideo.preload = "auto";

    function useNativePlayer() {
      if (tracksideVideo.canPlayType("application/vnd.apple.mpegurl")) {
        tracksideVideo.src = tracksideVideo.dataset.stream;
        updatePlayback();
      } else {
        useLowResolution();
      }
    }

    if (!window.MediaSource && !window.ManagedMediaSource) {
      useNativePlayer();
      return;
    }

    const player = document.createElement("script");
    player.src = "assets/hls.light-1.7.4.min.js";
    player.addEventListener("error", useNativePlayer, {once:true});
    player.addEventListener("load", () => {
      if (!window.Hls?.isSupported()) {
        useNativePlayer();
        return;
      }
      hls = new window.Hls({
        startLevel:0,
        maxBufferLength:12,
        abrEwmaDefaultEstimate:450000
      });
      hls.on(window.Hls.Events.ERROR, (_event, error) => {
        if (error.fatal) useLowResolution();
      });
      hls.on(window.Hls.Events.MEDIA_ATTACHED, updatePlayback);
      hls.loadSource(tracksideVideo.dataset.stream);
      hls.attachMedia(tracksideVideo);
    }, {once:true});
    document.head.append(player);
  }

  function updateTrackside() {
    prepareStream();
    updatePlayback();
  }

  if (canObserve) {
    const playbackObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateTrackside();
    }, {threshold:0.08});
    playbackObserver.observe(tracksideVideo);
  }
  tracksideVideo.addEventListener("canplay", updatePlayback);
  tracksideVideo.addEventListener("error", () => {
    if (prepared && !hls) useLowResolution();
  });
  document.addEventListener("visibilitychange", updateTrackside);
  motion.addEventListener("change", updateTrackside);
  updateTrackside();
}
