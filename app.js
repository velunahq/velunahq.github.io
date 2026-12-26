(function () {
  'use strict';

  var announcer = document.getElementById('live-announcer');

  function announce(message) {
    if (!announcer) return;
    announcer.textContent = '';
    setTimeout(function () {
      announcer.textContent = message;
    }, 30);
  }

  // -----------------------------------------------------------
  // 0. Header frosted state on scroll
  // -----------------------------------------------------------
  var siteHeader = document.querySelector('.site-header');
  if (siteHeader) {
    function syncHeaderScroll() {
      siteHeader.classList.toggle('is-scrolled', window.scrollY > 24);
    }
    syncHeaderScroll();
    window.addEventListener('scroll', syncHeaderScroll, { passive: true });
  }

  // -----------------------------------------------------------
  // 0b. Active desktop nav link indicator on scroll
  // -----------------------------------------------------------
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-header .nav-link'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    var navMap = {};
    var navSections = [];
    navLinks.forEach(function (link) {
      var hash = link.getAttribute('href');
      if (!hash || hash.charAt(0) !== '#') return;
      var section = document.getElementById(hash.slice(1));
      if (section) {
        navMap[section.id] = link;
        navSections.push(section);
      }
    });

    function setActiveNav(id) {
      navLinks.forEach(function (link) {
        var isMatch = id && navMap[id] === link;
        link.classList.toggle('is-active', !!isMatch);
        if (isMatch) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    var navObserver = new IntersectionObserver(function (entries) {
      if (window.scrollY < 120) {
        setActiveNav(null);
        return;
      }
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          setActiveNav(entry.target.id);
        }
      });
    }, { rootMargin: '-32% 0px -58% 0px', threshold: 0 });

    navSections.forEach(function (sec) {
      navObserver.observe(sec);
    });

    window.addEventListener('scroll', function () {
      if (window.scrollY < 120) setActiveNav(null);
    }, { passive: true });
  }

  // -----------------------------------------------------------
  // 1. Mobile navigation drawer
  // -----------------------------------------------------------
  var menuToggle = document.getElementById('menu-toggle');
  var drawer = document.getElementById('mobile-drawer');
  var drawerOverlay = document.getElementById('drawer-overlay');
  var drawerClose = document.getElementById('drawer-close');

  var drawerTimer = null;

  function openDrawer() {
    if (!drawer || !menuToggle) return;
    if (drawerTimer) {
      clearTimeout(drawerTimer);
      drawerTimer = null;
    }
    drawer.hidden = false;
    if (drawerOverlay) drawerOverlay.hidden = false;
    void drawer.offsetWidth;
    drawer.classList.add('is-open');
    if (drawerOverlay) drawerOverlay.classList.add('is-open');
    menuToggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (drawerClose) drawerClose.focus();
  }

  function closeDrawer(restoreFocus) {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    if (drawerOverlay) drawerOverlay.classList.remove('is-open');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    drawerTimer = setTimeout(function () {
      if (drawer && !drawer.classList.contains('is-open')) {
        drawer.hidden = true;
        if (drawerOverlay) drawerOverlay.hidden = true;
      }
    }, 420);
    if (restoreFocus && menuToggle) menuToggle.focus();
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      if (drawer && drawer.hidden) openDrawer();
      else closeDrawer(true);
    });
  }

  if (drawerClose) {
    drawerClose.addEventListener('click', function () {
      closeDrawer(true);
    });
  }

  if (drawerOverlay) {
    drawerOverlay.addEventListener('click', function () {
      closeDrawer(true);
    });
  }

  if (drawer) {
    drawer.querySelectorAll('[data-close-drawer]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeDrawer(false);
      });
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && !drawer.hidden) {
      closeDrawer(true);
    }
  });

  // -----------------------------------------------------------
  // Accessible tablist helper (click + Arrow/Home/End)
  // -----------------------------------------------------------
  function initTablist(tabs, vertical, onActivate) {
    if (!tabs.length) return function () {};

    function activate(tab, moveFocus) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.setAttribute('tabindex', selected ? '0' : '-1');
        var panelId = t.getAttribute('aria-controls');
        var panel = panelId ? document.getElementById(panelId) : null;
        if (panel) panel.hidden = !selected;
      });
      if (onActivate) onActivate(tab);
      if (moveFocus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        activate(tab, false);
      });

      tab.addEventListener('keydown', function (e) {
        var nextKey = vertical ? 'ArrowDown' : 'ArrowRight';
        var prevKey = vertical ? 'ArrowUp' : 'ArrowLeft';
        var nextIndex = null;
        if (e.key === nextKey || e.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        else if (e.key === prevKey || e.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIndex = 0;
        else if (e.key === 'End') nextIndex = tabs.length - 1;

        if (nextIndex !== null) {
          e.preventDefault();
          activate(tabs[nextIndex], true);
        }
      });
    });

    return activate;
  }

  // -----------------------------------------------------------
  // 2. Seamless continuous slow-gliding cards showcase
  // -----------------------------------------------------------
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var glideViewport = document.getElementById('glide-viewport');
  var glideTrack = document.getElementById('glide-track');
  var glideCards = Array.prototype.slice.call(document.querySelectorAll('.glide-card'));
  var glideTabs = Array.prototype.slice.call(document.querySelectorAll('.glide-tab'));

  if (glideViewport && glideTrack && glideCards.length) {
    var slidesMeta = glideCards.map(function (card) {
      var img = card.querySelector('img');
      return {
        src: img ? img.getAttribute('src') : '',
        alt: img ? img.getAttribute('alt') : '',
        width: img ? img.getAttribute('width') : '',
        height: img ? img.getAttribute('height') : '',
        title: card.getAttribute('data-title') || ''
      };
    });

    // Clone cards once for a seamless infinite loop
    glideCards.forEach(function (card) {
      var clone = card.cloneNode(true);
      clone.classList.remove('is-active');
      clone.removeAttribute('id');
      clone.removeAttribute('role');
      clone.removeAttribute('tabindex');
      clone.setAttribute('aria-hidden', 'true');
      var img = clone.querySelector('img');
      if (img) img.setAttribute('loading', 'lazy');
      glideTrack.appendChild(clone);
    });

    var speed = 28; // pixels per second: continuous slow gallery glide
    var loopWidth = 0;
    var offset = 0;
    var isDragging = false;
    var isJumping = false;
    var lightboxOpen = false;
    var lastTime = null;
    var dragStartX = 0;
    var dragStartOffset = 0;
    var hasDragged = false;
    var pointerCardIdx = null;

    // Lightbox elements
    var lightbox = document.getElementById('shot-lightbox');
    var lightboxImg = document.getElementById('lightbox-img');
    var lightboxTitle = document.getElementById('lightbox-title');
    var lightboxPrev = document.getElementById('lightbox-prev');
    var lightboxNext = document.getElementById('lightbox-next');
    var lightboxClose = document.getElementById('lightbox-close');
    var lightboxIndex = 0;
    var lastFocused = null;
    var closeTimer = null;

    function renderLightbox(idx) {
      if (!slidesMeta.length || !lightboxImg) return;
      lightboxIndex = (idx + slidesMeta.length) % slidesMeta.length;
      var meta = slidesMeta[lightboxIndex];
      lightboxImg.src = meta.src;
      lightboxImg.alt = meta.alt;
      if (meta.width) lightboxImg.setAttribute('width', meta.width);
      if (meta.height) lightboxImg.setAttribute('height', meta.height);
      if (lightboxTitle) lightboxTitle.textContent = meta.title;
    }

    function openLightbox(idx, triggerEl) {
      if (!lightbox) return;
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      lastFocused = triggerEl || document.activeElement;
      renderLightbox(idx);
      lightboxOpen = true;
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      // Force reflow before adding open class so CSS transition animates smoothly
      void lightbox.offsetWidth;
      lightbox.classList.add('is-open');
      if (lightboxClose) lightboxClose.focus();
    }

    function closeLightbox() {
      if (!lightbox || !lightboxOpen) return;
      lightboxOpen = false;
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
      closeTimer = setTimeout(function () {
        if (!lightboxOpen) lightbox.hidden = true;
      }, prefersReduced ? 0 : 280);
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (lightboxPrev) {
      lightboxPrev.addEventListener('click', function () {
        renderLightbox(lightboxIndex - 1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener('click', function () {
        renderLightbox(lightboxIndex + 1);
      });
    }
    if (lightbox) {
      var lbTouchStartX = 0;
      var lbTouchStartY = 0;
      var lbSwipeX = 0;
      var lbSwiping = false;
      var lbTouchActive = false;

      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) closeLightbox();
      });

      lightbox.addEventListener('touchstart', function (e) {
        if (!lightboxOpen || e.touches.length !== 1) return;
        lbTouchStartX = e.touches[0].clientX;
        lbTouchStartY = e.touches[0].clientY;
        lbSwipeX = 0;
        lbSwiping = false;
        lbTouchActive = true;
      }, { passive: true });

      lightbox.addEventListener('touchmove', function (e) {
        if (!lbTouchActive || e.touches.length !== 1) {
          lbTouchActive = false;
          return;
        }
        var dx = e.touches[0].clientX - lbTouchStartX;
        var dy = e.touches[0].clientY - lbTouchStartY;

        if (!lbSwiping) {
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            lbSwiping = true;
          } else if (Math.abs(dy) > 12) {
            lbTouchActive = false;
            return;
          }
        }

        if (lbSwiping) {
          e.preventDefault();
          lbSwipeX = dx;
          if (!prefersReduced && lightboxImg) {
            lightboxImg.style.transition = 'none';
            lightboxImg.style.transform = 'translateX(' + (dx * 0.42).toFixed(1) + 'px)';
            lightboxImg.style.opacity = Math.max(0.55, 1 - Math.abs(dx) / 420).toFixed(3);
          }
        }
      }, { passive: false });

      function endLightboxSwipe() {
        if (lbSwiping) {
          if (Math.abs(lbSwipeX) >= 48) {
            renderLightbox(lbSwipeX < 0 ? lightboxIndex + 1 : lightboxIndex - 1);
          }
          if (lightboxImg) {
            lightboxImg.style.transition = prefersReduced
              ? 'none'
              : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease';
            lightboxImg.style.transform = '';
            lightboxImg.style.opacity = '';
          }
        }
        lbTouchActive = false;
        lbSwiping = false;
        lbSwipeX = 0;
      }

      lightbox.addEventListener('touchend', endLightboxSwipe, { passive: true });
      lightbox.addEventListener('touchcancel', endLightboxSwipe, { passive: true });
    }

    document.addEventListener('keydown', function (e) {
      if (!lightboxOpen) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') renderLightbox(lightboxIndex + 1);
      else if (e.key === 'ArrowLeft') renderLightbox(lightboxIndex - 1);
    });

    function measureLoop() {
      var firstClone = glideTrack.children[glideCards.length];
      if (!firstClone || !glideCards[0]) return;
      loopWidth = firstClone.offsetLeft - glideCards[0].offsetLeft;
    }

    function wrapOffset(val) {
      if (loopWidth <= 0) return 0;
      return ((val % loopWidth) + loopWidth) % loopWidth;
    }

    function updateCardDepth() {
      if (prefersReduced) return;
      var viewHalf = glideViewport.clientWidth / 2;
      if (viewHalf <= 0) return;
      var center = offset + viewHalf;
      var cards = glideTrack.children;
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var cardCenter = card.offsetLeft + card.offsetWidth / 2;
        var t = Math.min(Math.abs(cardCenter - center) / Math.max(viewHalf, 1), 1);
        var eased = t * t * (3 - 2 * t);
        var depthScale = 1 - 0.05 * eased;
        var depthOpacity = 1 - 0.32 * eased;
        card.style.setProperty('--depth-scale', depthScale.toFixed(4));
        card.style.setProperty('--depth-opacity', depthOpacity.toFixed(3));
      }
    }

    function renderOffset() {
      glideTrack.style.transform = 'translate3d(' + (-offset).toFixed(2) + 'px, 0, 0)';
      updateCardDepth();
    }

    function setActiveTab(idx) {
      glideTabs.forEach(function (tab, i) {
        var selected = i === idx;
        tab.setAttribute('aria-selected', String(selected));
        tab.setAttribute('tabindex', selected ? '0' : '-1');
      });
    }

    function syncActiveTabFromOffset() {
      if (loopWidth <= 0) return;
      var center = offset + glideViewport.clientWidth / 2;
      var bestIdx = 0;
      var bestDist = Infinity;
      glideCards.forEach(function (card, i) {
        var cardCenter = card.offsetLeft + card.offsetWidth / 2;
        var d = Math.abs(cardCenter - center);
        var wrappedD = Math.min(d, loopWidth - d);
        if (wrappedD < bestDist) {
          bestDist = wrappedD;
          bestIdx = i;
        }
      });
      setActiveTab(bestIdx);
    }

    function jumpToCard(idx, moveFocus) {
      measureLoop();
      if (loopWidth <= 0 || !glideCards[idx]) return;
      var card = glideCards[idx];
      var target = wrapOffset(card.offsetLeft + card.offsetWidth / 2 - glideViewport.clientWidth / 2);
      offset = target;
      isJumping = true;
      glideTrack.classList.add('is-jumping');
      renderOffset();
      setActiveTab(idx);
      if (moveFocus && glideTabs[idx]) glideTabs[idx].focus();
      setTimeout(function () {
        glideTrack.classList.remove('is-jumping');
        isJumping = false;
      }, 540);
    }

    measureLoop();
    if (loopWidth > 0 && glideCards[0]) {
      offset = wrapOffset(glideCards[0].offsetLeft + glideCards[0].offsetWidth / 2 - glideViewport.clientWidth / 2);
      renderOffset();
    }

    window.addEventListener('load', function () {
      measureLoop();
      if (loopWidth > 0 && offset === 0 && glideCards[0]) {
        offset = wrapOffset(glideCards[0].offsetLeft + glideCards[0].offsetWidth / 2 - glideViewport.clientWidth / 2);
      }
      renderOffset();
    });

    window.addEventListener('resize', function () {
      measureLoop();
      offset = wrapOffset(offset);
      renderOffset();
    }, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        measureLoop();
      });
      ro.observe(glideTrack);
    }

    function tick(now) {
      if (lastTime === null) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // Never stops on hover; only pauses during drag, lightbox preview, reduced motion, or hidden tab
      if (!prefersReduced && !isDragging && !isJumping && !lightboxOpen && !document.hidden && loopWidth > 0) {
        offset = wrapOffset(offset + speed * dt);
        renderOffset();
        syncActiveTabFromOffset();
      }
      window.requestAnimationFrame(tick);
    }

    window.requestAnimationFrame(tick);

    glideViewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var hitCard = e.target && e.target.closest ? e.target.closest('.glide-card') : null;
      pointerCardIdx = hitCard ? Number(hitCard.getAttribute('data-index')) : null;
      isDragging = true;
      hasDragged = false;
      dragStartX = e.clientX;
      dragStartOffset = offset;
      glideViewport.classList.add('is-dragging');
      glideTrack.classList.remove('is-jumping');
      isJumping = false;
      if (glideViewport.setPointerCapture) {
        try { glideViewport.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });

    glideViewport.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var delta = e.clientX - dragStartX;
      if (Math.abs(delta) > 6) hasDragged = true;
      offset = wrapOffset(dragStartOffset - delta);
      renderOffset();
      syncActiveTabFromOffset();
    });

    function endDrag() {
      if (!isDragging) return;
      isDragging = false;
      glideViewport.classList.remove('is-dragging');
      if (!hasDragged && pointerCardIdx !== null && !isNaN(pointerCardIdx)) {
        openLightbox(pointerCardIdx, glideCards[pointerCardIdx]);
      }
      pointerCardIdx = null;
    }

    glideViewport.addEventListener('pointerup', endDrag);
    glideViewport.addEventListener('pointercancel', function () {
      isDragging = false;
      pointerCardIdx = null;
      glideViewport.classList.remove('is-dragging');
    });

    // Keyboard activation for original cards
    glideCards.forEach(function (card, index) {
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(index, card);
        }
      });
    });

    glideTabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        jumpToCard(index, false);
      });
      tab.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          jumpToCard((index + 1) % glideTabs.length, true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          jumpToCard((index - 1 + glideTabs.length) % glideTabs.length, true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          jumpToCard(0, true);
        } else if (e.key === 'End') {
          e.preventDefault();
          jumpToCard(glideTabs.length - 1, true);
        }
      });
    });
  }

  // -----------------------------------------------------------
  // 3. OS Download tabs + client OS detection
  // -----------------------------------------------------------
  var osTabs = Array.prototype.slice.call(document.querySelectorAll('.os-tab'));
  var osIndicator = document.getElementById('os-tab-indicator');

  function syncOsIndicator(tab, instant) {
    if (!osIndicator || !tab) return;
    if (instant) osIndicator.classList.add('is-instant');
    osIndicator.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
    osIndicator.style.width = tab.offsetWidth + 'px';
    if (instant) {
      void osIndicator.offsetWidth;
      osIndicator.classList.remove('is-instant');
    }
  }

  var activateOsTab = initTablist(osTabs, false, function (tab) {
    syncOsIndicator(tab, false);
  });

  var ua = navigator.userAgent || '';
  var isMobile = /Android|iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isWindows = !isMobile && /Win32|Win64|Windows|WinCE/i.test(ua);
  var isMac = !isMobile && /Macintosh|MacIntel|MacPPC|Mac68K/i.test(ua);
  var isLinux = !isMobile && /Linux/i.test(ua);

  var mobileNote = document.getElementById('mobile-note');
  if (isMobile && mobileNote) {
    mobileNote.hidden = false;
  }

  var detected = isLinux
    ? { tabId: 'tab-linux', label: 'Linux' }
    : isWindows
      ? { tabId: 'tab-windows', label: 'Windows' }
      : isMac
        ? { tabId: 'tab-macos', label: 'macOS' }
        : null;

  var activeOsTab = osTabs[0] || null;
  if (detected) {
    var detectedTab = document.getElementById(detected.tabId);
    if (detectedTab) {
      activeOsTab = detectedTab;
      activateOsTab(detectedTab, false);
    }
    var heroLabel = document.getElementById('hero-dl-label');
    if (heroLabel) {
      heroLabel.textContent = 'Download for ' + detected.label;
    }
  }

  if (activeOsTab) syncOsIndicator(activeOsTab, true);

  window.addEventListener('resize', function () {
    var current = document.querySelector('.os-tab[aria-selected="true"]');
    if (current) syncOsIndicator(current, true);
  }, { passive: true });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      var current = document.querySelector('.os-tab[aria-selected="true"]');
      if (current) syncOsIndicator(current, true);
    });
  }

  // -----------------------------------------------------------
  // 4. Single-fire scroll reveals
  // -----------------------------------------------------------
  var revealItems = document.querySelectorAll('.reveal');
  if (revealItems.length) {
    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealItems.forEach(function (el) {
        el.classList.add('is-visible');
      });
    } else {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

      revealItems.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  // -----------------------------------------------------------
  // 6. Clipboard copy buttons
  // -----------------------------------------------------------
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    var labelEl = btn.querySelector('.copy-label');
    var originalLabel = labelEl ? labelEl.textContent : btn.textContent;
    var timer = null;

    function setLabel(text) {
      if (labelEl) labelEl.textContent = text;
      else btn.textContent = text;
    }

    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target) return;
      var text = target.textContent.trim();

      var onSuccess = function () {
        btn.classList.add('is-copied');
        setLabel('Copied');
        announce('Command copied to clipboard.');
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          btn.classList.remove('is-copied');
          setLabel(originalLabel);
        }, 2000);
      };

      var onFail = function () {
        btn.classList.remove('is-copied');
        setLabel('Failed');
        announce('Could not copy command. Select and copy it manually.');
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          setLabel(originalLabel);
        }, 2500);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onSuccess, function () {
          if (fallbackCopy(text)) onSuccess();
          else onFail();
        });
      } else if (fallbackCopy(text)) {
        onSuccess();
      } else {
        onFail();
      }
    });
  });

  // -----------------------------------------------------------
  // 7. Smooth FAQ accordion animation
  // -----------------------------------------------------------
  document.querySelectorAll('.faq-list details').forEach(function (details) {
    var summary = details.querySelector('summary');
    var answer = details.querySelector('.faq-answer');
    if (!summary || !answer) return;
    var anim = null;
    var ease = 'cubic-bezier(0.16, 1, 0.3, 1)';

    function cleanup() {
      details.style.height = '';
      details.style.overflow = '';
      anim = null;
    }

    summary.addEventListener('click', function (e) {
      e.preventDefault();
      if (prefersReduced || !details.animate) {
        details.open = !details.open;
        return;
      }
      if (anim) anim.finish();
      var startH = details.offsetHeight;
      details.style.overflow = 'hidden';

      if (details.open) {
        anim = details.animate(
          { height: [startH + 'px', summary.offsetHeight + 'px'] },
          { duration: 240, easing: ease }
        );
        anim.onfinish = function () {
          details.open = false;
          cleanup();
        };
      } else {
        details.open = true;
        var endH = details.offsetHeight;
        anim = details.animate(
          { height: [startH + 'px', endH + 'px'] },
          { duration: 280, easing: ease }
        );
        answer.animate(
          { opacity: [0, 1], transform: ['translateY(-4px)', 'none'] },
          { duration: 280, easing: ease }
        );
        anim.onfinish = cleanup;
      }
    });
  });

  // -----------------------------------------------------------
  // 8. Live GitHub stars and release assets (R-27 states)
  // -----------------------------------------------------------
  var starEl = document.getElementById('gh-star-count');
  if (starEl) {
    var cachedStars = null;
    try {
      cachedStars = localStorage.getItem('veluna-gh-stars');
    } catch (e) {}
    if (cachedStars) starEl.textContent = cachedStars;

    fetch('https://api.github.com/repos/velunahq/veluna')
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (repo) {
        if (!repo || typeof repo.stargazers_count !== 'number') {
          if (!cachedStars) starEl.textContent = 'Star';
          return;
        }
        var count = repo.stargazers_count;
        var formatted = count >= 1000
          ? (count / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
          : String(count);
        starEl.textContent = formatted;
        try {
          localStorage.setItem('veluna-gh-stars', formatted);
        } catch (e) {}
      })
      .catch(function () {
        if (!cachedStars) starEl.textContent = 'Star';
      });
  }

  var releaseStatus = document.getElementById('release-status');
  var heroReleaseMeta = document.getElementById('hero-release-meta');
  var footerChangelog = document.getElementById('footer-changelog');

  function setReleaseFallback() {
    if (!releaseStatus) return;
    releaseStatus.textContent = 'Could not reach GitHub API. Links point to latest releases.';
  }

  fetch('https://api.github.com/repos/velunahq/veluna/releases/latest')
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (rel) {
      if (!rel || !Array.isArray(rel.assets)) {
        setReleaseFallback();
        return;
      }

      var tag = rel.tag_name || 'v0.1.9';
      if (heroReleaseMeta) heroReleaseMeta.textContent = tag;
      if (footerChangelog && rel.html_url) footerChangelog.href = rel.html_url;
      if (releaseStatus) {
        var dateText = '';
        if (rel.published_at) {
          var d = new Date(rel.published_at);
          if (!isNaN(d.getTime())) dateText = ' · ' + d.toISOString().slice(0, 10);
        }
        releaseStatus.textContent = 'Latest release: ' + tag + dateText;
      }

      var assetMap = [
        { test: function (n) { return n.endsWith('.appimage'); }, id: 'dl-appimage' },
        { test: function (n) { return n.endsWith('.deb'); }, id: 'dl-deb' },
        { test: function (n) { return n.endsWith('.rpm'); }, id: 'dl-rpm' },
        { test: function (n) { return n.indexOf('.pkg.tar.zst') !== -1; }, id: 'dl-arch' },
        { test: function (n) { return n.endsWith('.exe'); }, id: 'dl-exe' },
        { test: function (n) { return n.endsWith('.msi'); }, id: 'dl-msi' },
        { test: function (n) { return n.endsWith('.dmg'); }, id: 'dl-dmg' }
      ];

      rel.assets.forEach(function (asset) {
        var name = (asset.name || '').toLowerCase();
        var url = asset.browser_download_url;
        if (!url) return;
        assetMap.forEach(function (entry) {
          if (entry.test(name)) {
            var el = document.getElementById(entry.id);
            if (el) el.href = url;
          }
        });
      });
    })
    .catch(function () {
      setReleaseFallback();
    });
})();
