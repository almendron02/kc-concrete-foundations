/* ==========================================================================
   KC Concrete Foundations LLC — Client Interactions
   Progressive enhancement: group reveals, project filters, native <dialog>,
   and accessible post-interaction form validation.
   ========================================================================== */

(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 0. Explicit page transitions across browsers (including Safari and Firefox).
  // The shared header stays in place while the page content enters/exits.
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clearPageMotion = () => {
    document.body.classList.remove('page-leaving', 'page-entering');
  };
  if (!prefersReducedMotion) {
    document.body.classList.add('page-entering');
    let navigating = false;
    window.addEventListener('pageshow', (event) => {
      navigating = false;
      if (event.persisted) clearPageMotion();
    });
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotionQuery.matches) return;
      const link = event.target.closest('a[href]');
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
      const canonical = (path) => path.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
      if (canonical(url.pathname) === canonical(location.pathname) && url.search === location.search) return;
      event.preventDefault();
      if (navigating) return;
      navigating = true;
      document.body.classList.remove('page-entering');
      document.body.classList.add('page-leaving');
      setTimeout(() => location.assign(url.href), 260);
    });
  }

  // 1. Reveal the content of every section separately — even long project grids.
  // No JS or reduced motion: all content is immediately visible.
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const targets = new Set();
    document.querySelectorAll('main > section:not(:first-child) > .container').forEach(group => {
      [...group.children].forEach(child => {
        if (child.matches('.visually-hidden, script, style, dialog')) return;
        if (child.matches('.gallery-grid, .services-grid, .case-grid, .service-grid')) {
          [...child.children].forEach(card => targets.add(card));
        } else {
          targets.add(child);
        }
      });
    });
    document.querySelectorAll('.footer-callout, .footer-grid > .footer-col, .footer-bottom').forEach(el => targets.add(el));
    const show = (el) => {
      el.classList.remove('motion-pending');
      el.classList.add('motion-visible');
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          show(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    let delay = 0;
    targets.forEach(target => {
      const rect = target.getBoundingClientRect();
      if (rect.top < window.innerHeight - 20) {
        show(target);
        return;
      }
      target.style.setProperty('--reveal-delay', (delay++ % 3) * 65 + 'ms');
      target.classList.add('motion-pending');
      target.addEventListener('focusin', () => { show(target); io.unobserve(target); }, { once: true });
      io.observe(target);
    });
    reducedMotionQuery.addEventListener?.('change', event => {
      if (event.matches) { targets.forEach(show); io.disconnect(); clearPageMotion(); }
    });
  }

  // 1b. Cursor Spotlight & Subtle Magnetic CTA (Fine Pointer + Motion Allowed)
  const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (isFinePointer && !prefersReducedMotion) {
    document
      .querySelectorAll('.hero-card, .service-card, .credentials-item, .kpi-card, .case-card, .project-card')
      .forEach((el) => el.setAttribute('data-spotlight', ''));

    let pendingSpotlight = null;
    document.addEventListener(
      'pointermove',
      (e) => {
        const card = e.target.closest('[data-spotlight]');
        if (!card) return;
        if (pendingSpotlight) cancelAnimationFrame(pendingSpotlight);
        pendingSpotlight = requestAnimationFrame(() => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
          card.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
        });
      },
      { passive: true }
    );

    document.querySelectorAll('.btn').forEach((btn) => {
      btn.addEventListener(
        'pointermove',
        (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
          const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 5;
          btn.style.setProperty('--bx', `${dx.toFixed(1)}px`);
          btn.style.setProperty('--by', `${dy.toFixed(1)}px`);
        },
        { passive: true }
      );
      btn.addEventListener('pointerleave', () => {
        btn.style.setProperty('--bx', '0px');
        btn.style.setProperty('--by', '0px');
      });
    });
  }

  // 1c. Interactive Before / After Comparison Sliders
  document.querySelectorAll('.ba-compare').forEach((compare) => {
    const range = compare.querySelector('.ba-compare__range');
    if (!range) return;
    const updatePos = () => {
      compare.style.setProperty('--pos', `${range.value}%`);
    };
    range.addEventListener('input', updatePos);
    updatePos();
  });

  // 1d. Smooth, bounded parallax on every hero; one passive scroll listener.
  if (!prefersReducedMotion) {
    const media = [...document.querySelectorAll('.hero__media, .page-hero__media')];
    const progress = !CSS.supports('animation-timeline: scroll()') ? document.querySelector('.scroll-progress') : null;
    let ticking = false;
    const update = () => {
      ticking = false;
      media.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const distance = Math.min(1, Math.max(0, (96 - rect.top) / Math.max(1, rect.height)));
        el.style.setProperty('--parallax-y', Math.round(distance * rect.height * 0.15) + 'px');
      });
      if (progress) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progress.style.transform = 'scaleX(' + Math.min(1, window.scrollY / maxScroll) + ')';
      }
    };
    const schedule = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
  }

  // 2. Accessible mobile drawer, with support for browsers without Popover.
  const navToggle = document.querySelector('[popovertarget="mobile-drawer"]');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (navToggle && mobileDrawer) {
    const nativePopover = typeof mobileDrawer.showPopover === 'function' && typeof mobileDrawer.hidePopover === 'function';
    const isOpen = () => nativePopover ? mobileDrawer.matches(':popover-open') : mobileDrawer.hasAttribute('data-open');
    const sync = () => {
      const open = isOpen();
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? navToggle.dataset.closeLabel : navToggle.dataset.openLabel);
    };
    const close = (restoreFocus = false) => {
      if (!isOpen()) return;
      if (nativePopover) mobileDrawer.hidePopover();
      else mobileDrawer.removeAttribute('data-open');
      sync();
      if (restoreFocus) navToggle.focus();
    };
    if (nativePopover) {
      mobileDrawer.addEventListener('toggle', sync);
    } else {
      mobileDrawer.removeAttribute('popover');
      navToggle.addEventListener('click', () => {
        mobileDrawer.toggleAttribute('data-open');
        sync();
        if (isOpen()) mobileDrawer.querySelector('a')?.focus();
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen()) close(true);
      });
      document.addEventListener('click', (event) => {
        if (isOpen() && !mobileDrawer.contains(event.target) && !navToggle.contains(event.target)) close();
      });
    }
    mobileDrawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => close()));
    const desktopNav = window.matchMedia('(min-width: 1281px)');
    desktopNav.addEventListener?.('change', (event) => { if (event.matches) close(); });
    sync();
  }

  // 3. Project Gallery Filter Buttons
  const filterBtns = document.querySelectorAll('.filter-btn[data-filter]');
  const projectCards = document.querySelectorAll('.project-card[data-category]');
  const filterStatus = document.getElementById('filter-status');

  if (filterBtns.length && projectCards.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selected = btn.dataset.filter;
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));

        let visibleCount = 0;
        projectCards.forEach((card) => {
          const cats = (card.dataset.category || '').split(/\s+/);
          const match = selected === 'all' || cats.includes(selected);
          card.hidden = !match;
          if (match) visibleCount += 1;
        });

        if (filterStatus) {
          const lang = document.documentElement.lang || 'en';
          filterStatus.textContent = lang.startsWith('es')
            ? `Mostrando ${visibleCount} proyectos.`
            : `Showing ${visibleCount} projects.`;
        }
      });
    });
  }

  // 4. Native <dialog> Lightbox for Project Photos
  const lightbox = document.getElementById('project-lightbox');
  if (lightbox) {
    const lbImg = lightbox.querySelector('.lightbox__img');
    const lbTitle = lightbox.querySelector('#lightbox-title');
    const lbLoc = lightbox.querySelector('#lightbox-loc');

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-lightbox-src]');
      if (!trigger) return;
      lbImg.src = trigger.dataset.lightboxSrc;
      lbImg.alt = trigger.dataset.lightboxAlt || '';
      lbTitle.textContent = trigger.dataset.lightboxTitle || '';
      lbLoc.textContent = trigger.dataset.lightboxLoc || '';
      lightbox.showModal();
    });

    // Backdrop click fallback for browsers without closedby="any"
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) {
        lightbox.close();
      }
    });
  }

  // 5. Estimate Form: Post-interaction validation (:user-invalid + ARIA sync)
  const estimateForm = document.getElementById('estimate-form');
  if (estimateForm) {
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);

    const flagged = new WeakSet();
    const announced = new WeakSet();
    let announceTimer;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const syncAria = (el, shouldAnnounce = false) => {
      if (!el.matches?.('input, select, textarea')) return;
      const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
      const invalid = supportsUserInvalid
        ? el.matches(':user-invalid')
        : el.classList.contains('user-invalid-fallback');

      if (invalid) {
        if (shouldAnnounce && !announced.has(el)) {
          const err = document.getElementById(el.dataset.error);
          if (err) {
            const label = el.labels?.[0]?.textContent?.trim() || '';
            clearTimeout(announceTimer);
            announceTimer = setTimeout(() => {
              announcer.textContent = `${label}: ${err.textContent.trim()}`;
            }, 350);
          }
          announced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
      }
    };

    estimateForm.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));

    estimateForm.addEventListener(
      'blur',
      (e) => {
        const el = e.target;
        if (!CSS.supports('selector(:user-invalid)') && el.checkValidity) {
          el.classList.toggle('user-invalid-fallback', !el.validity.valid);
        }
        syncAria(el, true);
      },
      true
    );

    estimateForm.addEventListener('input', (e) => {
      const el = e.target;
      if (!CSS.supports('selector(:user-invalid)') && el.checkValidity && el.classList.contains('user-invalid-fallback')) {
        el.classList.toggle('user-invalid-fallback', !el.validity.valid);
      }
      if (el.hasAttribute('aria-invalid')) syncAria(el);
    });

    estimateForm.addEventListener(
      'invalid',
      (e) => {
        const el = e.target;
        if (!CSS.supports('selector(:user-invalid)')) {
          el.classList.add('user-invalid-fallback');
        }
        announced.add(el);
        syncAria(el);
      },
      true
    );

    // File list display
    const fileInput = document.getElementById('plan-files');
    const fileOutput = document.getElementById('file-list-output');
    if (fileInput && fileOutput) {
      fileInput.addEventListener('change', () => {
        if (!fileInput.files.length) {
          fileOutput.textContent = '';
          return;
        }
        const names = [...fileInput.files].map((f) => `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`);
        fileOutput.textContent = names.join(', ');
      });
    }

    const statusBox = document.getElementById('estimate-status');
    estimateForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!estimateForm.checkValidity()) {
        const firstInvalid = estimateForm.querySelector(':invalid');
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      const company = document.getElementById('company-name')?.value?.trim() || '';
      const lang = document.documentElement.lang || 'en';
      if (statusBox) {
        statusBox.hidden = false;
        statusBox.textContent = lang.startsWith('es')
          ? `Solicitud preparada para ${company || 'su proyecto'}. Para envío directo inmediato o adjuntar planos grandes, escríbanos a estimates@kcconcretefoundations.com o llame al +1 678 629 7100.`
          : `Estimate request prepared for ${company || 'your project'}. Our team reviews plans within 1 business day — for immediate dispatch or large plan sets, email estimates@kcconcretefoundations.com or call +1 678 629 7100.`;
      }
      announcer.textContent = statusBox?.textContent || '';
    });
  }
})();
