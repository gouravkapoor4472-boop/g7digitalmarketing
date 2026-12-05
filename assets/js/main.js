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

  /* 5. Contact Form Validation, Verified Fetch Submission & Duplicate Guard */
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

      /* Client-side honeypot & field validation */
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
          'Your enquiry was already received moments ago. Please wait before submitting the same request again, or ' +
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
      showFeedback('pending', 'Sending your enquiry and verifying delivery...');

      var params = new URLSearchParams();
      params.append('submittedAt', new Date().toISOString());
      params.append('name', name);
      params.append('business', business);
      params.append('email', email);
      params.append('phone', phone);
      params.append('service', selectedService);
      params.append('budget', selectedBudget);
      params.append('website', website);
      params.append('message', message);
      params.append('hp_field', hpValue);
      params.append('elapsedMs', String(Date.now() - formLoadedAt));
      params.append('submissionId', createSubmissionId());
      params.append('pageUrl', window.location.href);

      var controller = typeof AbortController === 'function' ? new AbortController() : null;
      var timeoutId = setTimeout(function () {
        if (controller) controller.abort();
      }, 12000);

      /* Simple application/x-www-form-urlencoded POST avoids CORS preflight and reads verified JSON from Apps Script */
      fetch(sheetUrl, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        body: params,
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          return response.text().then(function (rawText) {
            var data = null;
            try {
              data = JSON.parse(rawText);
            } catch (parseErr) {
              data = null;
            }
            if (!response.ok || !data) {
              throw new Error('Backend did not return a verified JSON confirmation.');
            }
            return data;
          });
        })
        .then(function (data) {
          if (data.duplicate === true) {
            pushEvent('form_submit_error', { reason: 'duplicate', page_path: window.location.pathname });
            showFeedback(
              'error',
              escapeHtml(data.error || 'This enquiry was already submitted recently.') + ' ' +
              '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">Message us on WhatsApp &rarr;</a>'
            );
            return;
          }

          var saveConfirmed = data.saved === true || (data.ok === true && typeof data.saved === 'undefined');
          var mailConfirmed = data.emailSent === true;

          if (data.ok !== true || !saveConfirmed || !mailConfirmed) {
            var serverMsg = data.error || 'The enquiry could not be fully saved and confirmed by email.';
            pushEvent('form_submit_error', { reason: 'backend_rejected', page_path: window.location.pathname });
            showFeedback(
              'error',
              'Submission not confirmed: ' + escapeHtml(serverMsg) + ' Please try again or ' +
              '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message G7 directly on WhatsApp &rarr;</a>'
            );
            return;
          }

          recordRecentSubmission(fingerprint);
          pushEvent('form_submit', {
            form_id: 'contactForm',
            service_selected: selectedService,
            delivery_method: 'google_apps_script_verified',
            page_path: window.location.pathname
          });

          showFeedback(
            'success',
            'Thank you, ' + escapeHtml(name) + '. Your enquiry has been saved and confirmed. We will respond shortly — or ' +
            '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">message us on WhatsApp &rarr;</a>'
          );
          contactForm.reset();
          formLoadedAt = Date.now();
        })
        .catch(function (err) {
          var reason = err && err.name === 'AbortError' ? 'timeout' : 'network_or_invalid_response';
          pushEvent('form_submit_error', { reason: reason, page_path: window.location.pathname });
          showFeedback(
            'error',
            'We could not verify delivery of your enquiry (' + (reason === 'timeout' ? 'request timed out' : 'server verification unavailable') + '). ' +
            'Your enquiry was NOT confirmed. Please retry or ' +
            '<a href="' + waDirectHref + '" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700;">chat directly on WhatsApp &rarr;</a>'
          );
        })
        .finally(function () {
          clearTimeout(timeoutId);
          isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = defaultBtnText;
          }
        });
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
