/**
 * G7 Digital Marketing — Verified Lead Capture & Email Notification Handler
 *
 * SETUP INSTRUCTIONS:
 * 1. Open script.google.com under the Google account owning your Enquiries Spreadsheet.
 * 2. Paste this file into Code.gs.
 * 3. In Project Settings -> Script Properties (recommended), OR inside DEFAULT_CONFIG below:
 *      - NOTIFICATION_EMAIL : your real business email address
 *      - SPREADSHEET_ID     : the ID from your Google Sheet URL (between /d/ and /edit)
 *      - SHEET_NAME         : tab name (default "Enquiries")
 *    (If this script is container-bound directly to the Google Sheet, SPREADSHEET_ID can be left blank.)
 * 4. Click Deploy -> Manage deployments -> Edit -> New version -> Web app
 *    Execute as: Me | Who has access: Anyone -> Deploy.
 * 5. Run authorizePermissionsOnce() once in the Apps Script editor to grant Sheet & MailApp access.
 */

var DEFAULT_CONFIG = {
  SPREADSHEET_ID: '', // Optional if bound to the Sheet; otherwise set Script Property SPREADSHEET_ID
  SHEET_NAME: 'Enquiries',
  NOTIFICATION_EMAIL: '', // Set Script Property NOTIFICATION_EMAIL or enter your business email here
  MIN_FILL_TIME_MS: 1200,
  DEDUP_WINDOW_SECONDS: 600,
  TIMEZONE: 'Asia/Kolkata'
};

var HEADERS = [
  'Submission Date & Time',
  'Full Name',
  'Business Name',
  'Email',
  'Phone Number',
  'Service Required',
  'Estimated Budget',
  'Website URL',
  'Project Details',
  'Submission ID'
];

/**
 * Health check endpoint (GET) so deployment URL status can be verified cleanly.
 */
function doGet() {
  var cfg = getConfig_();
  return jsonResponse_({
    ok: true,
    service: 'g7-enquiry-handler',
    status: 'ready',
    emailConfigured: isValidEmail_(cfg.notificationEmail)
  });
}

/**
 * Handles enquiry POST submissions from the website contact form.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var lockAcquired = false;

  try {
    lock.waitLock(10000);
    lockAcquired = true;

    var params = parsePayload_(e);

    // 1. Spam & Bot Protection
    if (params.hp_field) {
      return jsonResponse_({
        ok: false,
        saved: false,
        emailSent: false,
        error: 'Spam check triggered.'
      });
    }

    var elapsedMs = Number(params.elapsedMs || 0);
    if (elapsedMs > 0 && elapsedMs < DEFAULT_CONFIG.MIN_FILL_TIME_MS) {
      return jsonResponse_({
        ok: false,
        saved: false,
        emailSent: false,
        error: 'Submission occurred too quickly. Please review your details and submit again.'
      });
    }

    // 2. Server-Side Validation
    var name = cleanText_(params.name, 120);
    var business = cleanText_(params.business, 160);
    var email = cleanText_(params.email, 180).toLowerCase();
    var phone = cleanText_(params.phone, 30);
    var service = cleanText_(params.service, 120) || 'Not specified';
    var budget = cleanText_(params.budget, 120) || 'Not specified';
    var website = cleanText_(params.website, 250);
    var message = cleanText_(params.message, 2500);
    var submissionId = cleanText_(params.submissionId, 80) || ('srv_' + Date.now());

    if (name.length < 2) {
      return jsonResponse_({ ok: false, saved: false, emailSent: false, error: 'Full name is required.' });
    }
    if (!isValidEmail_(email)) {
      return jsonResponse_({ ok: false, saved: false, emailSent: false, error: 'A valid email address is required.' });
    }

    var phoneDigits = phone.replace(/\D/g, '');
    if (phone && (phoneDigits.length < 7 || phoneDigits.length > 15)) {
      return jsonResponse_({ ok: false, saved: false, emailSent: false, error: 'Phone number must contain 7 to 15 digits.' });
    }

    if (website && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(website)) {
      return jsonResponse_({ ok: false, saved: false, emailSent: false, error: 'Website URL must start with http:// or https://.' });
    }

    var linkCount = (message.match(/https?:\/\//gi) || []).length;
    if (linkCount > 3) {
      return jsonResponse_({ ok: false, saved: false, emailSent: false, error: 'Too many links in project details.' });
    }

    // 3. Duplicate Submission Guard (10-minute CacheService window)
    var cache = CacheService.getScriptCache();
    var idCacheKey = 'id_' + submissionId;
    var dedupHash = computeHash_([email, service.toLowerCase(), message.toLowerCase()].join('|'));
    var contentCacheKey = 'enq_' + dedupHash;

    if (cache.get(idCacheKey) || cache.get(contentCacheKey)) {
      return jsonResponse_({
        ok: false,
        duplicate: true,
        saved: false,
        emailSent: false,
        error: 'This enquiry was already saved recently. Please wait a few minutes before sending another copy.'
      });
    }

    // 4. Open Spreadsheet & Ensure Tab + Header Row
    var cfg = getConfig_();
    var sheet = getTargetSheet_(cfg);
    var now = new Date();
    var formattedTime = Utilities.formatDate(now, cfg.timezone, 'dd MMM yyyy, hh:mm:ss a') + ' IST';

    var rowValues = [
      formattedTime,
      name,
      business || '—',
      email,
      phone || '—',
      service,
      budget,
      website || '—',
      message || '—',
      submissionId
    ];

    var rowsBefore = sheet.getLastRow();
    sheet.appendRow(rowValues);
    SpreadsheetApp.flush();
    var rowsAfter = sheet.getLastRow();

    if (rowsAfter <= rowsBefore) {
      return jsonResponse_({
        ok: false,
        saved: false,
        emailSent: false,
        error: 'Could not verify row creation in Google Sheets.'
      });
    }

    // Cache both keys immediately after verified Sheet write
    cache.put(idCacheKey, '1', DEFAULT_CONFIG.DEDUP_WINDOW_SECONDS);
    cache.put(contentCacheKey, '1', DEFAULT_CONFIG.DEDUP_WINDOW_SECONDS);

    // 5. Send Notification Email
    if (!isValidEmail_(cfg.notificationEmail)) {
      return jsonResponse_({
        ok: false,
        saved: true,
        emailSent: false,
        error: 'Enquiry was saved to Google Sheets, but NOTIFICATION_EMAIL is not configured in Apps Script.'
      });
    }

    try {
      sendEnquiryNotification_(cfg.notificationEmail, {
        formattedTime: formattedTime,
        name: name,
        business: business,
        email: email,
        phone: phone,
        service: service,
        budget: budget,
        website: website,
        message: message,
        submissionId: submissionId,
        sheetUrl: sheet.getParent().getUrl()
      });
    } catch (mailErr) {
      return jsonResponse_({
        ok: false,
        saved: true,
        emailSent: false,
        error: 'Saved to Google Sheets, but email notification failed: ' + mailErr.message
      });
    }

    return jsonResponse_({
      ok: true,
      saved: true,
      emailSent: true,
      submissionId: submissionId,
      message: 'Enquiry saved and notification email sent.'
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      saved: false,
      emailSent: false,
      error: 'Server error while saving enquiry: ' + (err && err.message ? err.message : String(err))
    });
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

/**
 * Run once manually inside the Apps Script editor to approve SpreadsheetApp & MailApp scopes.
 */
function authorizePermissionsOnce() {
  var cfg = getConfig_();
  Logger.log('Configured Email: ' + (cfg.notificationEmail || 'NOT SET'));
  var sheet = getTargetSheet_(cfg);
  Logger.log('Connected Spreadsheet: ' + sheet.getParent().getName() + ' | Tab: ' + sheet.getName());
  Logger.log('Remaining daily MailApp quota: ' + MailApp.getRemainingDailyQuota());
}

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  return {
    spreadsheetId: (props.getProperty('SPREADSHEET_ID') || DEFAULT_CONFIG.SPREADSHEET_ID || '').trim(),
    sheetName: (props.getProperty('SHEET_NAME') || DEFAULT_CONFIG.SHEET_NAME || 'Enquiries').trim(),
    notificationEmail: (props.getProperty('NOTIFICATION_EMAIL') || DEFAULT_CONFIG.NOTIFICATION_EMAIL || '').trim(),
    timezone: DEFAULT_CONFIG.TIMEZONE
  };
}

function getTargetSheet_(cfg) {
  var ss = cfg.spreadsheetId
    ? SpreadsheetApp.openById(cfg.spreadsheetId)
    : SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error('No Google Spreadsheet connected. Set SPREADSHEET_ID in Script Properties or bind this script to your Sheet.');
  }

  var sheet = ss.getSheetByName(cfg.sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(cfg.sheetName);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#071120').setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    SpreadsheetApp.flush();
  }

  return sheet;
}

function sendEnquiryNotification_(recipient, data) {
  var subject = '[G7 Lead] ' + data.service + ' — ' + data.name + (data.business ? ' (' + data.business + ')' : '');

  var plainBody = [
    'New Website Enquiry — G7 Digital Marketing',
    '--------------------------------------------------',
    'Submitted At     : ' + data.formattedTime,
    'Full Name        : ' + data.name,
    'Business Name    : ' + (data.business || '—'),
    'Email            : ' + data.email,
    'Phone / WhatsApp : ' + (data.phone || '—'),
    'Service Required : ' + data.service,
    'Estimated Budget : ' + data.budget,
    'Website URL      : ' + (data.website || '—'),
    'Submission ID    : ' + data.submissionId,
    '',
    'Project Details:',
    data.message || '—',
    '',
    'View Google Sheet: ' + data.sheetUrl
  ].join('\n');

  var htmlBody = ''
    + '<div style="font-family:Arial,sans-serif;max-width:600px;color:#0B0F17;">'
    + '<div style="background:#071120;color:#FFFFFF;padding:18px 22px;border-radius:8px 8px 0 0;">'
    + '<strong style="font-size:16px;">New Enquiry — G7 Digital Marketing</strong><br>'
    + '<span style="font-size:12px;color:#93C5FD;">' + escapeHtml_(data.formattedTime) + '</span>'
    + '</div>'
    + '<table style="width:100%;border-collapse:collapse;border:1px solid #E2E8F0;">'
    + rowHtml_('Full Name', data.name)
    + rowHtml_('Business Name', data.business || '—')
    + rowHtml_('Email', data.email)
    + rowHtml_('Phone / WhatsApp', data.phone || '—')
    + rowHtml_('Service Required', data.service)
    + rowHtml_('Estimated Budget', data.budget)
    + rowHtml_('Website URL', data.website || '—')
    + rowHtml_('Project Details', data.message || '—')
    + rowHtml_('Submission ID', data.submissionId)
    + '</table>'
    + '<p style="margin-top:14px;font-size:12px;color:#475569;">'
    + '<a href="' + escapeHtml_(data.sheetUrl) + '">Open Enquiries Google Sheet</a> &middot; Reply directly to this email to contact ' + escapeHtml_(data.name) + '.'
    + '</p>'
    + '</div>';

  MailApp.sendEmail({
    to: recipient,
    replyTo: data.email,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody
  });
}

function rowHtml_(label, val) {
  return '<tr>'
    + '<td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:bold;background:#F8FAFC;width:170px;vertical-align:top;">' + escapeHtml_(label) + '</td>'
    + '<td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;white-space:pre-wrap;">' + escapeHtml_(val) + '</td>'
    + '</tr>';
}

function parsePayload_(e) {
  if (e && e.parameter && Object.keys(e.parameter).length > 0) {
    return e.parameter;
  }
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (err) {
      return {};
    }
  }
  return {};
}

function cleanText_(val, maxLen) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function computeHash_(input) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('').slice(0, 24);
}

function escapeHtml_(str) {
  return String(str || '').replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
