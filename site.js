(() => {
  'use strict';

  const menuToggle = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('#site-nav');
  const setMenuOpen = (open) => {
    menuToggle.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
  };

  menuToggle.addEventListener('click', () => {
    setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
  });
  navigation.querySelectorAll('a').forEach((anchor) => {
    anchor.addEventListener('click', () => setMenuOpen(false));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });
  window.matchMedia('(min-width: 1001px)').addEventListener('change', (event) => {
    if (event.matches) setMenuOpen(false);
  });

  document.querySelectorAll('[data-gallery]').forEach((gallery) => {
    const image = gallery.querySelector('[data-gallery-image]');
    const note = gallery.querySelector('[data-gallery-note]');
    const destination = gallery.querySelector('[data-view-cta]');
    const selectors = gallery.querySelectorAll('[data-view-src]');
    selectors.forEach((selector) => {
      selector.addEventListener('click', () => {
        if (selector.getAttribute('aria-pressed') === 'true') return;
        selectors.forEach((item) => item.setAttribute('aria-pressed', String(item === selector)));
        image.src = selector.dataset.viewSrc;
        image.alt = selector.dataset.viewAlt;
        note.textContent = selector.dataset.viewNote;
        if (destination) destination.href = selector.dataset.viewLink;
      });
    });
  });

  const resourceFilter = document.querySelector('#resource-filter');
  if (resourceFilter) {
    const rows = document.querySelectorAll('[data-resource-product]');
    const count = document.querySelector('[data-resource-count]');
    resourceFilter.addEventListener('change', () => {
      let visible = 0;
      rows.forEach((row) => {
        row.hidden = resourceFilter.value !== 'all' && row.dataset.resourceProduct !== resourceFilter.value;
        if (!row.hidden) visible += 1;
      });
      count.textContent = `${visible} ${visible === 1 ? 'resource' : 'resources'}`;
    });
  }

  const introVideo = document.querySelector('[data-intro-video]');
  if (introVideo) {
    const player = document.querySelector('[data-intro-player]');
    const soundButton = player.querySelector('[data-intro-sound]');
    const playButton = player.querySelector('[data-intro-play]');
    const status = player.querySelector('[data-intro-status]');
    const errorMessage = player.querySelector('[data-intro-error]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let autoplayAttempted = false;
    let heardNarration = false;
    let inView = false;
    let playbackRequest = 0;
    let unavailable = false;
    const durationLabel = status.textContent;
    introVideo.defaultMuted = true;
    introVideo.muted = true;
    introVideo.volume = 1;
    introVideo.querySelector('track').track.mode = 'showing';
    soundButton.hidden = false;
    playButton.hidden = false;

    const updateIntroControls = () => {
      const audible = !introVideo.muted && introVideo.volume > 0;
      const playing = !introVideo.paused && !introVideo.ended;
      soundButton.textContent = audible ? 'Mute sound' : 'Turn sound on';
      soundButton.setAttribute('aria-pressed', String(audible));
      playButton.textContent = introVideo.ended ? 'Replay introduction' : playing ? 'Pause introduction' : 'Play introduction';
      status.textContent = unavailable ? 'Video unavailable' : introVideo.ended ? 'Introduction complete' : playing ? audible ? 'Playing with sound' : 'Playing without sound' : introVideo.currentTime > 0 ? 'Paused' : durationLabel;
      player.dataset.playback = unavailable ? 'unavailable' : introVideo.ended ? 'ended' : playing ? audible ? 'playing-audible' : 'playing-muted' : 'paused';
    };
    const pauseIntro = () => {
      playbackRequest += 1;
      introVideo.autoplay = false;
      introVideo.pause();
      updateIntroControls();
    };
    const playIntro = async (automatic = false) => {
      const request = ++playbackRequest;
      if (unavailable) return;
      if (introVideo.ended) introVideo.currentTime = 0;
      if (automatic) introVideo.muted = false;
      introVideo.autoplay = automatic;
      try {
        await introVideo.play();
      } catch (error) {
        if (automatic && request === playbackRequest && !unavailable) {
          introVideo.muted = true;
          // Make one muted fallback only when the browser denies audible autoplay.
          if (error.name === 'NotAllowedError' && inView && !document.hidden &&
              !reducedMotion.matches && !navigator.connection?.saveData) {
            try {
              await introVideo.play();
            } catch {
              // Keep explicit play and sound controls available if both attempts are blocked.
            }
          }
        }
      } finally {
        if (request === playbackRequest) {
          introVideo.autoplay = false;
          updateIntroControls();
        }
      }
    };
    soundButton.addEventListener('click', () => {
      playbackRequest += 1;
      if (!introVideo.muted && introVideo.volume > 0) {
        introVideo.muted = true;
      } else {
        // Start at the beginning the first time a visitor chooses to hear the film.
        if (!heardNarration || introVideo.ended) introVideo.currentTime = 0;
        introVideo.muted = false;
        if (introVideo.volume === 0) introVideo.volume = 1;
        void playIntro();
      }
      updateIntroControls();
    });
    playButton.addEventListener('click', () => {
      if (!introVideo.paused && !introVideo.ended) {
        pauseIntro();
      } else {
        void playIntro();
      }
    });
    ['play', 'playing', 'pause', 'ended', 'volumechange'].forEach((name) => {
      introVideo.addEventListener(name, updateIntroControls);
    });
    introVideo.addEventListener('timeupdate', () => {
      if (!introVideo.paused && !introVideo.muted && introVideo.volume > 0 && introVideo.currentTime > 0.1) {
        heardNarration = true;
      }
    });
    const handleIntroError = () => {
      unavailable = true;
      introVideo.muted = true;
      pauseIntro();
      soundButton.disabled = true;
      playButton.disabled = true;
      errorMessage.hidden = false;
    };
    introVideo.addEventListener('error', handleIntroError);
    introVideo.querySelector('source').addEventListener('error', handleIntroError);
    const checkInitialVideoError = () => {
      if (introVideo.error || introVideo.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) handleIntroError();
    };
    if (document.readyState === 'complete') checkInitialVideoError();
    else window.addEventListener('load', checkInitialVideoError, {once: true});
    document.querySelector('[data-intro-skip]').addEventListener('click', pauseIntro);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseIntro();
    });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) pauseIntro();
    });
    const introVisibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      if (!inView) {
        pauseIntro();
      } else if (!autoplayAttempted) {
        autoplayAttempted = true;
        if (!reducedMotion.matches && !navigator.connection?.saveData && !document.hidden) {
          void playIntro(true);
        }
      }
    }, { threshold: [0, 0.2] });
    introVisibility.observe(introVideo);
    updateIntroControls();
  }

  const logoVideo = document.querySelector('[data-logo-motion]');
  if (logoVideo) {
    const control = document.querySelector('[data-motion-control]');
    const label = control.querySelector('[data-motion-label]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let requestedPlayback = !reducedMotion.matches && !navigator.connection?.saveData;
    let inView = true;
    let unavailable = false;
    logoVideo.muted = true;

    const updateLabel = () => {
      control.setAttribute('aria-pressed', String(!requestedPlayback));
      control.setAttribute('aria-label', requestedPlayback ? 'Pause logo animation' : 'Play logo animation');
      label.textContent = requestedPlayback ? 'Pause motion' : 'Play motion';
    };
    const synchronizePlayback = () => {
      updateLabel();
      if (unavailable || !requestedPlayback || !inView || document.hidden) {
        logoVideo.pause();
        return;
      }
      const attempt = logoVideo.play();
      if (attempt) attempt.catch(() => {
        if (!inView || document.hidden || !requestedPlayback) return;
        requestedPlayback = false;
        updateLabel();
      });
    };
    control.addEventListener('click', () => {
      requestedPlayback = !requestedPlayback;
      synchronizePlayback();
    });
    reducedMotion.addEventListener('change', () => {
      requestedPlayback = !reducedMotion.matches;
      synchronizePlayback();
    });
    document.addEventListener('visibilitychange', synchronizePlayback);
    logoVideo.addEventListener('error', () => {
      unavailable = true;
      logoVideo.pause();
      control.hidden = true;
    });
    const visibility = new IntersectionObserver((entries) => {
      inView = entries[0].isIntersecting;
      synchronizePlayback();
    }, { threshold: 0.1 });
    visibility.observe(logoVideo);
    synchronizePlayback();
  }
})();
