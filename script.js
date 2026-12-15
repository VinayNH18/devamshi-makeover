(function () {
  'use strict';

  var STORAGE_KEY = 'devanshi_selected_services_v2';
  var WHATSAPP_NUMBER = '917990610185';

  /* ------------------------------------------------------------------------
     1. Mobile Navigation Toggle
     ------------------------------------------------------------------------ */
  var mobileMenuBtn = document.getElementById('mobileMenuBtn');
  var primaryNav = document.getElementById('primaryNav');

  if (mobileMenuBtn && primaryNav) {
    mobileMenuBtn.addEventListener('click', function () {
      var isOpen = primaryNav.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
      mobileMenuBtn.textContent = isOpen ? 'Close' : 'Menu';
    });

    primaryNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        primaryNav.classList.remove('open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        mobileMenuBtn.textContent = 'Menu';
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && primaryNav.classList.contains('open')) {
        primaryNav.classList.remove('open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        mobileMenuBtn.textContent = 'Menu';
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Category Filter Tabs (Gallery & Catalogue)
     ------------------------------------------------------------------------ */
  var filterGroups = document.querySelectorAll('[data-filter-group]');
  filterGroups.forEach(function (group) {
    var targetSelector = group.getAttribute('data-filter-group');
    var tabs = group.querySelectorAll('.filter-tab');
    var items = document.querySelectorAll(targetSelector);

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var filter = tab.getAttribute('data-filter');

        tabs.forEach(function (t) {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        items.forEach(function (item) {
          var cat = item.getAttribute('data-category');
          if (filter === 'all' || cat === filter) {
            item.removeAttribute('hidden');
          } else {
            item.setAttribute('hidden', '');
          }
        });
      });
    });
  });

  /* ------------------------------------------------------------------------
     3. Persistent Service Selection (Enquiry List - No Pricing)
     ------------------------------------------------------------------------ */
  var selectedServices = new Map();
  var selectButtons = document.querySelectorAll('.select-service-btn');
  var receiptItemsEl = document.getElementById('receiptItems');
  var receiptCountEl = document.getElementById('receiptCount');
  var clearEstimateBtn = document.getElementById('clearEstimateBtn');
  var bookingServicesInput = document.getElementById('bookingServices');

  function loadSavedServices() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) {
          if (item && item.id && item.name) {
            selectedServices.set(item.id, { id: item.id, name: item.name });
          }
        });
      }
    } catch (e) {
      // Ignore storage errors in restricted browsing modes
    }
  }

  function persistServices() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(selectedServices.values())));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function syncSelectionUI() {
    selectButtons.forEach(function (btn) {
      var id = btn.getAttribute('data-id');
      if (selectedServices.has(id)) {
        btn.classList.add('selected');
        btn.textContent = 'Added';
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('selected');
        btn.textContent = 'Add to Enquiry';
        btn.setAttribute('aria-pressed', 'false');
      }
    });

    if (!receiptItemsEl) return;

    if (selectedServices.size === 0) {
      receiptItemsEl.innerHTML =
        '<p class="empty-selection-msg">No services added yet. Select services from the catalogue or type your requested services in the form.</p>';
      if (receiptCountEl) receiptCountEl.textContent = '0 services';
      return;
    }

    var names = [];
    receiptItemsEl.innerHTML = '';

    selectedServices.forEach(function (item) {
      names.push(item.name);

      var row = document.createElement('div');
      row.className = 'selected-item-row';

      var label = document.createElement('span');
      label.textContent = item.name;

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'remove-item-btn';
      removeBtn.textContent = 'Remove';
      removeBtn.setAttribute('aria-label', 'Remove ' + item.name);
      removeBtn.addEventListener('click', function () {
        selectedServices.delete(item.id);
        persistServices();
        syncSelectionUI();
        if (bookingServicesInput) {
          bookingServicesInput.value = Array.from(selectedServices.values())
            .map(function (s) { return s.name; })
            .join(', ');
        }
      });

      row.appendChild(label);
      row.appendChild(removeBtn);
      receiptItemsEl.appendChild(row);
    });

    if (receiptCountEl) {
      var count = selectedServices.size;
      receiptCountEl.textContent = count + (count === 1 ? ' service' : ' services');
    }
    if (bookingServicesInput) bookingServicesInput.value = names.join(', ');
  }

  loadSavedServices();
  syncSelectionUI();

  selectButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-id');
      var name = btn.getAttribute('data-name');

      if (selectedServices.has(id)) {
        selectedServices.delete(id);
      } else {
        selectedServices.set(id, { id: id, name: name });
      }
      persistServices();
      syncSelectionUI();
    });
  });

  if (clearEstimateBtn) {
    clearEstimateBtn.addEventListener('click', function () {
      selectedServices.clear();
      persistServices();
      syncSelectionUI();
      if (bookingServicesInput) bookingServicesInput.value = '';
    });
  }

  /* ------------------------------------------------------------------------
     4. Appointment & Pricing Enquiry Form (WhatsApp Integration)
     ------------------------------------------------------------------------ */
  var appointmentForm = document.getElementById('appointmentForm');
  var appointmentDateInput = document.getElementById('appointmentDate');
  var bookingConfirmation = document.getElementById('bookingConfirmation');
  var confirmationSummary = document.getElementById('confirmationSummary');
  var whatsappSummaryBtn = document.getElementById('whatsappSummaryBtn');
  var copySummaryBtn = document.getElementById('copySummaryBtn');
  var formErrorEl = document.getElementById('formErrorMsg');

  if (appointmentDateInput) {
    var today = new Date();
    var yyyy = today.getFullYear();
    var mm = String(today.getMonth() + 1).padStart(2, '0');
    var dd = String(today.getDate()).padStart(2, '0');
    appointmentDateInput.min = yyyy + '-' + mm + '-' + dd;
  }

  if (appointmentForm) {
    appointmentForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (formErrorEl) {
        formErrorEl.textContent = '';
        formErrorEl.classList.remove('visible');
      }

      var nameVal = (document.getElementById('clientName').value || '').trim();
      var phoneVal = (document.getElementById('clientPhone').value || '').trim();
      var dateVal = (document.getElementById('appointmentDate').value || '').trim();
      var slotVal = (document.getElementById('timeSlot').value || '').trim();
      var servicesVal = (document.getElementById('bookingServices').value || '').trim();
      var notesVal = (document.getElementById('skinNotes').value || '').trim();
      var consentEl = document.getElementById('bookingConsent');

      var digitsOnly = phoneVal.replace(/\D/g, '');
      if (nameVal.length < 2) {
        showFormError('Please enter your full name.');
        return;
      }
      if (digitsOnly.length < 10) {
        showFormError('Please enter a valid 10-digit phone or WhatsApp number.');
        return;
      }
      if (!dateVal) {
        showFormError('Please choose your preferred appointment date.');
        return;
      }
      if (!slotVal) {
        showFormError('Please select a preferred time slot.');
        return;
      }
      if (!servicesVal) {
        showFormError('Please select or type at least one service.');
        return;
      }
      if (consentEl && !consentEl.checked) {
        showFormError('Please confirm agreement to the Terms and Privacy Policy.');
        return;
      }

      var lines = [
        'Hello Devanshi Makeover,',
        'I would like to enquire about availability and pricing for an appointment:',
        '',
        'Name: ' + nameVal,
        'Phone: ' + phoneVal,
        'Preferred Date: ' + dateVal,
        'Preferred Time: ' + slotVal,
        'Services: ' + servicesVal
      ];

      if (notesVal) {
        lines.push('Notes: ' + notesVal);
      }

      var messageText = lines.join('\n');
      if (confirmationSummary) confirmationSummary.textContent = messageText;
      if (whatsappSummaryBtn) {
        whatsappSummaryBtn.href =
          'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(messageText);
      }
      if (bookingConfirmation) {
        bookingConfirmation.classList.add('visible');
        bookingConfirmation.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  function showFormError(msg) {
    if (!formErrorEl) return;
    formErrorEl.textContent = msg;
    formErrorEl.classList.add('visible');
  }

  if (copySummaryBtn && confirmationSummary) {
    copySummaryBtn.addEventListener('click', function () {
      var text = confirmationSummary.textContent || '';
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          copySummaryBtn.textContent = 'Copied';
          setTimeout(function () {
            copySummaryBtn.textContent = 'Copy Text';
          }, 2000);
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Gallery Lightbox Modal
     ------------------------------------------------------------------------ */
  var lightboxModal = document.getElementById('lightboxModal');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxTitle = document.getElementById('lightboxTitle');
  var lightboxSub = document.getElementById('lightboxSub');
  var lightboxClose = document.getElementById('lightboxClose');
  var galleryTriggers = document.querySelectorAll('[data-lightbox-src]');

  function closeLightbox() {
    if (!lightboxModal) return;
    lightboxModal.classList.remove('open');
    lightboxModal.setAttribute('aria-hidden', 'true');
  }

  if (lightboxModal && galleryTriggers.length > 0) {
    galleryTriggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var src = trigger.getAttribute('data-lightbox-src');
        var title = trigger.getAttribute('data-lightbox-title') || '';
        var sub = trigger.getAttribute('data-lightbox-sub') || '';

        if (lightboxImg) {
          lightboxImg.src = src;
          lightboxImg.alt = title;
        }
        if (lightboxTitle) lightboxTitle.textContent = title;
        if (lightboxSub) lightboxSub.textContent = sub;

        lightboxModal.classList.add('open');
        lightboxModal.setAttribute('aria-hidden', 'false');
        if (lightboxClose) lightboxClose.focus();
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener('click', closeLightbox);
    }

    lightboxModal.addEventListener('click', function (event) {
      if (event.target === lightboxModal) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && lightboxModal.classList.contains('open')) {
        closeLightbox();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. FAQ Accordion
     ------------------------------------------------------------------------ */
  var faqButtons = document.querySelectorAll('.faq-question');
  faqButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.faq-item');
      if (!item) return;
      var isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
      var indicator = btn.querySelector('.faq-indicator');
      if (indicator) indicator.textContent = isOpen ? '[-]' : '[+]';
    });
  });

  /* ------------------------------------------------------------------------
     7. Free Interactive Map (Leaflet.js + OpenStreetMap)
     Verified Plus Code: 4J27+9Q5, Baladia, Gujarat (23.100888, 69.614484)
     ------------------------------------------------------------------------ */
  var salonMapEl = document.getElementById('salonMap');
  if (salonMapEl && typeof window.L !== 'undefined') {
    var salonLat = 23.100888;
    var salonLng = 69.614484;

    var map = window.L.map('salonMap', {
      scrollWheelZoom: false
    }).setView([salonLat, salonLng], 16);

    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    var marker = window.L.marker([salonLat, salonLng]).addTo(map);
    marker.bindPopup(
      '<strong>Devanshi Makeover</strong><br>Near Baldeswar Mahadev, Baladiya, Bhuj-Kutch<br>Plus Code: 4J27+9Q5'
    ).openPopup();
  }
})();
