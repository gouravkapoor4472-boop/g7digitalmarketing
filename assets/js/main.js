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

  /* 3. Conversion Tracking (WhatsApp, Phone & Strategy Call CTAs) */
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var label = (link.textContent || '').trim().slice(0, 60);
    var locationTag = link.closest('header') ? 'header'
      : link.closest('footer') ? 'footer'
      : link.classList.contains('wa-float') ? 'floating_button'
      : 'page_body';

    if (href.indexOf('wa.me') !== -1) {
      pushEvent('whatsapp_click', {
        link_url: href,
        link_text: label,
        cta_location: locationTag,
        page_path: window.location.pathname
      });
    } else if (href.indexOf('tel:') === 0) {
      pushEvent('phone_click', {
        link_url: href,
        cta_location: locationTag,
        page_path: window.location.pathname
      });
    } else if (
      href.indexOf('#audit') !== -1 ||
      href.indexOf('Free+Website+Audit') !== -1 ||
      label.toLowerCase().indexOf('website audit') !== -1
    ) {
      pushEvent('audit_cta_click', {
        cta_text: label,
        link_url: href,
        cta_location: locationTag,
        page_path: window.location.pathname
      });
    } else if (
      link.classList.contains('btn-primary') ||
      link.classList.contains('btn-white') ||
      label.toLowerCase().indexOf('strategy call') !== -1 ||
      label.toLowerCase().indexOf('quote') !== -1
    ) {
      pushEvent('strategy_call_cta', {
        cta_text: label,
        link_url: href,
        cta_location: locationTag,
        page_path: window.location.pathname
      });
    }
  });

  /* 4. Prefill Service Select from Query Param or Audit Buttons */
  var serviceSelectEl = document.getElementById('cfService');
  if (serviceSelectEl && window.location.search) {
    try {
      var params = new URLSearchParams(window.location.search);
      var preService = params.get('service');
      if (preService) {
        Array.prototype.forEach.call(serviceSelectEl.options, function (opt) {
          if (opt.value.toLowerCase() === preService.toLowerCase() || opt.text.toLowerCase() === preService.toLowerCase()) {
            serviceSelectEl.value = opt.value;
          }
        });
      }
    } catch (err) {
      /* Ignore URLSearchParams errors on legacy browsers */
    }
  }

  document.querySelectorAll('[data-select-service]').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      if (!serviceSelectEl) return;
      var targetVal = trigger.getAttribute('data-select-service');
      if (targetVal) serviceSelectEl.value = targetVal;
    });
  });

  /* 5. Contact Form Validation, Hidden-Iframe + postMessage Verification & Duplicate Guard */
  var contactForm = document.getElementById('contactForm');
  if (contactForm) {
    var feedback = document.getElementById('formFeedback');
    var submitBtn = contactForm.querySelector('button[type="submit"]');
    var defaultBtnText = submitBtn ? submitBtn.textContent : 'Send Enquiry';
    var sheetUrl = 'https://script.google.com/macros/s/AKfycbwLT5ZeKN9XGfSCOk3KYie6AHPEyVHLO_r2PciCsadFaoc2HXDpKH-AqiJMGFje8iMf/exec';
    var formLoadedAt = Date.now();
    var isSubmitting = false;

    function showFeedback(type, htmlContent) {
      if (!feedback) return;
      var cls = type === 'success' ? 'is-success' : (type === 'pending' ? 'is-pending' : 'is-error');
      feedback.className = 'form-feedback ' + cls;
      feedback.innerHTML = htmlContent;
    }

    function createSubmissionId() {
      return 'g7_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
    }

    function checkRecentDuplicate(fingerprint) {
      try {
        var raw = window.sessionStorage.getItem('g7_last_enquiry');
        if (!raw) return false;
        var parsed = JSON.parse(raw);
        return parsed.fingerprint === fingerprint && (Date.now() - parsed.ts) < 90000;
      } catch (err) {
        return false;
      }
    }

    function recordRecentSubmission(fingerprint) {
      try {
        window.sessionStorage.setItem('g7_last_enquiry', JSON.stringify({
          fingerprint: fingerprint,
          ts: Date.now()
        }));
      } catch (err) {
        /* Ignore storage restrictions in private browsing */
      }
    }

    function isTrustedAppsScriptOrigin(origin) {
      if (!origin) return false;
      return /^https:\/\/([a-z0-9-]+\.)?googleusercontent\.com$/i.test(origin) ||
             /^https:\/\/script\.google\.com$/i.test(origin);
    }

    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      var nameEl = document.getElementById('cfName');
      var businessEl = document.getElementById('cfBusiness');
      var emailEl = document.getElementById('cfEmail');
      var phoneEl = document.getElementById('cfPhone');
      var websiteEl = document.getElementById('cfWebsite');
      var budgetEl = document.getElementById('cfBudget');
      var serviceEl = document.getElementById('cfService');
      var messageEl = document.getElementById('cfMessage');
      var consentEl = document.getElementById('cfConsent');
      var trapEl = document.getElementById('cfWebsiteTrap');

      var name = nameEl ? nameEl.value.trim() : '';
      var business = businessEl ? businessEl.value.trim() : '';
      var email = emailEl ? emailEl.value.trim() : '';
      var phone = phoneEl ? phoneEl.value.trim() : '';
      var website = websiteEl ? websiteEl.value.trim() : '';
      var budget = budgetEl ? budgetEl.value : '';
      var service = serviceEl ? serviceEl.value : '';
      var message = messageEl ? messageEl.value.trim() : '';
      var consentOk = consentEl ? consentEl.checked : true;
      var hpValue = trapEl ? trapEl.value.trim() : '';
      var waDirectHref = 'https://wa.me/message/YISI4KQVCBLKN1';

      if (hpValue) {
        showFeedback('error', 'Unable to process enquiry. Please use WhatsApp if you need assistance.');
        return;
      }

      var emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      var phoneDigits = phone.replace(/\D/g, '');
      var phoneValid = !phone || (phoneDigits.length >= 7 && phoneDigits.length <= 15);
      var websiteValid = !website || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(website);

      if (name.length < 2) {
        showFeedback('error', 'Please enter your full name.');
        if (nameEl) nameEl.focus();
        return;
      }
      if (!emailValid) {
        showFeedback('error', 'Please enter a valid email address.');
        if (emailEl) emailEl.focus();
        return;
      }
      if (!phoneValid) {
        showFeedback('error', 'Please enter a valid phone/WhatsApp number (7 to 15 digits) or leave it blank.');
        if (phoneEl) phoneEl.focus();
        return;
      }
      if (!websiteValid) {
        showFeedback('error', 'Please enter a full website URL starting with https:// or http:// (or leave it blank).');
        if (websiteEl) websiteEl.focus();
        return;
      }
      if (!consentOk) {
        showFeedback('error', 'Please confirm consent so we can reply to your enquiry.');
        if (consentEl) consentEl.focus();
        return;
      }

      var selectedService = service && service !== 'Select a service' ? service : 'Not specified';
      var selectedBudget = budget && budget !== 'Select estimated budget (optional)' ? budget : 'Not specified';
      var fingerprint = [email.toLowerCase(), selectedService.toLowerCase(), message.toLowerCase()].join('|');

      if (checkRecentDuplicate(fingerprint)) {
        showFeedback(
          'error',
          'Your enquiry was already submitted moments ago. Please wait before submitting the same request again, or ' +
          '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message us on WhatsApp &rarr;</a>'
        );
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        pushEvent('form_submit_error', { reason: 'offline', page_path: window.location.pathname });
        showFeedback(
          'error',
          'You appear to be offline, so we could not send your enquiry. Please reconnect and try again, or ' +
          '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message us on WhatsApp</a>.'
        );
        return;
      }

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending & verifying...';
      }
      showFeedback('pending', 'Submitting your enquiry and waiting for backend confirmation...');

      var frame = document.querySelector('iframe[name="hiddenSheetFrame"]');
      if (!frame) {
        frame = document.createElement('iframe');
        frame.name = 'hiddenSheetFrame';
        frame.title = 'Form submission background frame';
        frame.setAttribute('aria-hidden', 'true');
        frame.style.display = 'none';
        document.body.appendChild(frame);
      }

      var settled = false;
      var hardTimeoutId = null;
      var loadGraceId = null;

      function cleanupListeners() {
        clearTimeout(hardTimeoutId);
        clearTimeout(loadGraceId);
        window.removeEventListener('message', handlePostMessage);
        frame.onload = null;
        frame.onerror = null;
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnText;
        }
      }

      function settleError(reasonCode, userHtml) {
        if (settled) return;
        settled = true;
        cleanupListeners();
        pushEvent('form_submit_error', { reason: reasonCode, page_path: window.location.pathname });
        showFeedback('error', userHtml);
      }

      function handlePostMessage(event) {
        if (settled || !isTrustedAppsScriptOrigin(event.origin)) return;

        var data = event.data;
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data);
          } catch (err) {
            return;
          }
        }

        if (!data || data.type !== 'g7-form-result') return;

        settled = true;
        cleanupListeners();

        if (data.ok === true && data.emailSent !== false) {
          recordRecentSubmission(fingerprint);
          pushEvent('form_submit', {
            form_id: 'contactForm',
            service_selected: selectedService,
            delivery_method: 'google_apps_script_postmessage',
            page_path: window.location.pathname
          });
          showFeedback(
            'success',
            'Thank you, ' + escapeHtml(name) + '. ' + escapeHtml(data.message || 'Your enquiry has been saved and confirmed.') + ' ' +
            '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">Message us on WhatsApp &rarr;</a>'
          );
          contactForm.reset();
          formLoadedAt = Date.now();
          return;
        }

        var backendErr = data.message || data.error || 'Submission failed on the backend.';
        pushEvent('form_submit_error', { reason: 'backend_rejected', page_path: window.location.pathname });
        showFeedback(
          'error',
          escapeHtml(backendErr) + ' Please check your details or ' +
          '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message G7 directly on WhatsApp &rarr;</a>'
        );
      }

      window.addEventListener('message', handlePostMessage);

      /* Never treat iframe load as success: only start a short grace wait for g7-form-result postMessage */
      frame.onload = function () {
        if (settled) return;
        clearTimeout(loadGraceId);
        loadGraceId = setTimeout(function () {
          settleError(
            'postmessage_not_received',
            'Your enquiry could not be verified from the backend response. If you do not receive confirmation, please ' +
            '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message G7 directly on WhatsApp &rarr;</a>'
          );
        }, 2500);
      };

      frame.onerror = function () {
        settleError(
          'iframe_error',
          'Submission failed due to a connection error. Please ' +
          '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">reach us directly on WhatsApp &rarr;</a>'
        );
      };

      hardTimeoutId = setTimeout(function () {
        settleError(
          'timeout',
          'Backend confirmation timed out. Please retry or ' +
          '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">chat directly on WhatsApp &rarr;</a>'
        );
      }, 15000);

      var sheetForm = document.createElement('form');
      sheetForm.action = sheetUrl;
      sheetForm.method = 'POST';
      sheetForm.target = 'hiddenSheetFrame';
      sheetForm.style.display = 'none';

      var fields = {
        submittedAt: new Date().toISOString(),
        name: name,
        business: business,
        email: email,
        phone: phone,
        service: selectedService,
        budget: selectedBudget,
        website: website,
        message: message,
        hp_field: hpValue,
        elapsedMs: String(Date.now() - formLoadedAt),
        submissionId: createSubmissionId(),
        pageUrl: window.location.href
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
