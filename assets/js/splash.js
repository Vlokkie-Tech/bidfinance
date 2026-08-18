(() => {
  const SEEN_KEY = 'bidfinanceSplashSeen';
  const overlay = document.getElementById('splashOverlay');
  if (!overlay) return;

  // The inline snippet at the top of <body> already hid the overlay via
  // CSS (html.skip-splash) before it ever painted, if this isn't the
  // visitor's first load this session. Nothing left to do here.
  if (sessionStorage.getItem(SEEN_KEY)) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOLD_MS = reduced ? 1200 : 6200; // matches the 6.2s CSS timeline

  const bgVideo = overlay.querySelector('.splash-bg-video');
  if (bgVideo && !reduced) bgVideo.playbackRate = 1.4;

  document.documentElement.classList.add('splash-active');

  function dismiss() {
    overlay.classList.add('splash-fade-out');
    document.documentElement.classList.remove('splash-active');
    sessionStorage.setItem(SEEN_KEY, '1');
    overlay.addEventListener('transitionend', () => { overlay.hidden = true; }, { once: true });
  }

  setTimeout(dismiss, HOLD_MS);

  // Let an impatient visitor skip ahead.
  overlay.addEventListener('click', dismiss);
})();
