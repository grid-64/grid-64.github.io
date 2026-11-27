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
  let visible = !("IntersectionObserver" in window);

  function updateTracksidePlayback() {
    if (!visible || document.hidden || motion.matches) {
      tracksideVideo.pause();
      return;
    }
    tracksideVideo.muted = true;
    if (!tracksideVideo.hasAttribute("src")) tracksideVideo.src = tracksideVideo.dataset.src;
    tracksideVideo.play().catch(() => {});
  }

  if (!visible) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateTracksidePlayback();
    }, {threshold: 0.12}).observe(tracksideVideo);
  }
  document.addEventListener("visibilitychange", updateTracksidePlayback);
  motion.addEventListener("change", updateTracksidePlayback);
  updateTracksidePlayback();
}
