/* ==========================================================================
   KC Concrete Foundations LLC — Client Interactions
   Progressive enhancement: group reveals, project filters, native <dialog>,
   and accessible post-interaction form validation.
   ========================================================================== */

(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Group-isolated scroll reveal (GPU opacity + transform only)
  const revealGroups = document.querySelectorAll('.reveal-group');
  if (revealGroups.length) {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealGroups.forEach((el) => el.classList.add('is-visible'));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
      );
      revealGroups.forEach((el) => io.observe(el));
    }
  }

  // 2. Mobile drawer aria-expanded sync with native Popover API
  const navToggle = document.querySelector('[popovertarget="mobile-drawer"]');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (navToggle && mobileDrawer) {
    mobileDrawer.addEventListener('toggle', (e) => {
      navToggle.setAttribute('aria-expanded', e.newState === 'open' ? 'true' : 'false');
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (mobileDrawer.matches(':popover-open')) {
          mobileDrawer.hidePopover();
        }
      });
    });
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
