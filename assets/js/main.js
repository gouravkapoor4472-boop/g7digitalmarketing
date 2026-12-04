/* ==========================================================================
   G7 Digital Marketing — Interactive UI, Form Handling & Analytics Events
   ========================================================================== */

(function () {
  'use strict';

  function pushEvent(eventName, params) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: eventName }, params || {}));
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
  }

  /* 1. Mobile Navigation Drawer */
  var burgerBtn = document.getElementById('burgerBtn');
  var mobileDrawer = document.getElementById('mobileDrawer');

  if (burgerBtn && mobileDrawer) {
    burgerBtn.addEventListener('click', function () {
      var isOpen = document.body.classList.toggle('nav-open');
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
    });

    mobileDrawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        document.body.classList.remove('nav-open');
        burgerBtn.setAttribute('aria-expanded', 'false');
        mobileDrawer.setAttribute('aria-hidden', 'true');
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
        document.body.classList.remove('nav-open');
        burgerBtn.setAttribute('aria-expanded', 'false');
        mobileDrawer.setAttribute('aria-hidden', 'true');
        burgerBtn.focus();
      }
    });
  }

  /* Mobile Services Sub-Accordion */
  document.querySelectorAll('.mobile-sub-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('aria-controls');
      var panel = document.getElementById(targetId);
      if (!panel) return;
      var isOpen = panel.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  /* Desktop Dropdown Keyboard & Click Support */
  document.querySelectorAll('.nav-dropdown').forEach(function (dropdown) {
    var trigger = dropdown.querySelector('.nav-dropdown-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      var isOpen = dropdown.classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', function (e) {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });

  /* 2. Accessible FAQ Accordion */
  document.querySelectorAll('.faq-item .faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.faq-item');
      var wasOpen = item.classList.contains('open');

      document.querySelectorAll('.faq-item').forEach(function (other) {
        other.classList.remove('open');
        var q = other.querySelector('.faq-q');
        if (q) q.setAttribute('aria-expanded', 'false');
      });

      if (!wasOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* 3. Scroll Reveal (respects prefers-reduced-motion) */
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealEls = document.querySelectorAll('.reveal');

  if (!prefersReduced && 'IntersectionObserver' in window && revealEls.length) {
    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add('is-visible');
    });
  }

  /* 4. Conversion Tracking (WhatsApp, Phone & Primary CTAs) */
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var label = (link.textContent || '').trim().slice(0, 60);

    if (href.indexOf('wa.me') !== -1) {
      pushEvent('whatsapp_click', { link_url: href, link_text: label, page_path: window.location.pathname });
    } else if (href.indexOf('tel:') === 0) {
      pushEvent('phone_click', { link_url: href, page_path: window.location.pathname });
    } else if (link.classList.contains('btn-primary') || link.classList.contains('btn-white')) {
      pushEvent('cta_click', { cta_text: label, link_url: href, page_path: window.location.pathname });
    }
  });

  /* 5. Contact Form Validation, Google Sheets Submission & WhatsApp Handoff */
  var contactForm = document.getElementById('contactForm');
  if (contactForm) {
    var feedback = document.getElementById('formFeedback');
    var sheetUrl = 'https://script.google.com/macros/s/AKfycbxJKoxZ0GXwVB5dssk9I0b1Djjy3Y4JvWSD4rrLYB0Nnkkj04_0LkNS0GCYndqMffDG/exec';

    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();

      var nameEl = document.getElementById('cfName');
      var businessEl = document.getElementById('cfBusiness');
      var emailEl = document.getElementById('cfEmail');
      var phoneEl = document.getElementById('cfPhone');
      var serviceEl = document.getElementById('cfService');
      var messageEl = document.getElementById('cfMessage');

      var name = nameEl ? nameEl.value.trim() : '';
      var business = businessEl ? businessEl.value.trim() : '';
      var email = emailEl ? emailEl.value.trim() : '';
      var phone = phoneEl ? phoneEl.value.trim() : '';
      var service = serviceEl ? serviceEl.value : '';
      var message = messageEl ? messageEl.value.trim() : '';

      var emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      if (!name || !emailValid) {
        if (feedback) {
          feedback.className = 'form-feedback is-error';
          feedback.textContent = !name
            ? 'Please enter your full name so we know who to address.'
            : 'Please enter a valid email address.';
        }
        if (!name && nameEl) nameEl.focus();
        else if (!emailValid && emailEl) emailEl.focus();
        return;
      }

      /* Ensure hidden iframe exists */
      var frame = document.querySelector('iframe[name="hiddenSheetFrame"]');
      if (!frame) {
        frame = document.createElement('iframe');
        frame.name = 'hiddenSheetFrame';
        frame.title = 'Form submission target';
        frame.style.display = 'none';
        document.body.appendChild(frame);
      }

      /* Submit to existing Google Apps Script endpoint */
      var sheetForm = document.createElement('form');
      sheetForm.action = sheetUrl;
      sheetForm.method = 'POST';
      sheetForm.target = 'hiddenSheetFrame';
      sheetForm.style.display = 'none';

      var fields = {
        name: name,
        business: business,
        email: email,
        phone: phone,
        service: service && service !== 'Select a service' ? service : '',
        message: message
      };

      Object.keys(fields).forEach(function (key) {
        var input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = fields[key];
        sheetForm.appendChild(input);
      });

      document.body.appendChild(sheetForm);
      sheetForm.submit();
      document.body.removeChild(sheetForm);

      pushEvent('form_submit', {
        form_id: 'contactForm',
        service_selected: fields.service || 'not_specified',
        page_path: window.location.pathname
      });

      var waText = 'New enquiry from website:%0A' +
        'Name: ' + encodeURIComponent(name) + '%0A' +
        (business ? 'Business: ' + encodeURIComponent(business) + '%0A' : '') +
        'Email: ' + encodeURIComponent(email) + '%0A' +
        (phone ? 'Phone: ' + encodeURIComponent(phone) + '%0A' : '') +
        (fields.service ? 'Service required: ' + encodeURIComponent(fields.service) + '%0A' : '') +
        (message ? 'Message: ' + encodeURIComponent(message) : '');

      var waHref = 'https://wa.me/917888325580?text=' + waText;

      if (feedback) {
        feedback.className = 'form-feedback is-success';
        feedback.innerHTML = 'Thank you, ' + escapeHtml(name) + '. Your enquiry has been recorded. ' +
          '<a href="' + waHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">Continue on WhatsApp for a faster reply &rarr;</a>';
      }

      contactForm.reset();

      /* Also attempt WhatsApp handoff preserving existing workflow; inline link above remains as fallback */
      try {
        window.open(waHref, '_blank', 'noopener,noreferrer');
      } catch (err) {
        /* Inline confirmation link remains visible */
      }
    });
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 6. Blog Category Filter & Search */
  var blogGrid = document.getElementById('blogGrid');
  if (blogGrid) {
    var pills = document.querySelectorAll('.filter-pill');
    var searchInput = document.getElementById('blogSearch');
    var emptyState = document.getElementById('blogEmpty');
    var activeCategory = 'all';

    function filterArticles() {
      var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      var cards = blogGrid.querySelectorAll('[data-category]');
      var visibleCount = 0;

      cards.forEach(function (card) {
        var cats = (card.getAttribute('data-category') || '').toLowerCase();
        var text = card.textContent.toLowerCase();
        var catMatch = activeCategory === 'all' || cats.indexOf(activeCategory) !== -1;
        var textMatch = !query || text.indexOf(query) !== -1;

        if (catMatch && textMatch) {
          card.style.display = '';
          visibleCount++;
        } else {
          card.style.display = 'none';
        }
      });

      if (emptyState) {
        emptyState.style.display = visibleCount === 0 ? 'block' : 'none';
      }
    }

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pills.forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        activeCategory = (pill.getAttribute('data-filter') || 'all').toLowerCase();
        filterArticles();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', filterArticles);
    }
  }

  /* 7. Dynamic Year */
  document.querySelectorAll('.js-year').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
