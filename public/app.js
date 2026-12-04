const els = {
  simulateErrorBtn: document.getElementById('simulateErrorBtn'),
  resultCount: document.getElementById('resultCount'),
  filterForm: document.getElementById('filterForm'),
  searchInput: document.getElementById('searchInput'),
  domainFilter: document.getElementById('domainFilter'),
  modeFilter: document.getElementById('modeFilter'),
  loadingState: document.getElementById('loadingState'),
  errorState: document.getElementById('errorState'),
  errorMessage: document.getElementById('errorMessage'),
  retryBtn: document.getElementById('retryBtn'),
  emptyState: document.getElementById('emptyState'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  internshipList: document.getElementById('internshipList'),
  formStatus: document.getElementById('formStatus'),
  applicationForm: document.getElementById('applicationForm'),
  internshipId: document.getElementById('internshipId'),
  fullName: document.getElementById('fullName'),
  email: document.getElementById('email'),
  portfolioUrl: document.getElementById('portfolioUrl'),
  coverNote: document.getElementById('coverNote'),
  submitBtn: document.getElementById('submitBtn'),
  recentApplications: document.getElementById('recentApplications')
};

let dropdownPopulated = false;

function setBoardState(state, message = '') {
  els.loadingState.classList.toggle('hidden', state !== 'loading');
  els.errorState.classList.toggle('hidden', state !== 'error');
  els.emptyState.classList.toggle('hidden', state !== 'empty');
  els.internshipList.classList.toggle('hidden', state !== 'ready');

  if (state === 'error') {
    els.errorMessage.textContent = message || 'Unable to load internships.';
    els.resultCount.textContent = 'Error';
  } else if (state === 'loading') {
    els.resultCount.textContent = 'Loading...';
  }
}

function populateDropdown(internships) {
  if (dropdownPopulated || !internships.length) return;
  const currentVal = els.internshipId.value;
  els.internshipId.textContent = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a role...';
  els.internshipId.appendChild(placeholder);

  for (const item of internships) {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = `${item.id} — ${item.title} (${item.mode})`;
    els.internshipId.appendChild(opt);
  }

  if (currentVal) els.internshipId.value = currentVal;
  dropdownPopulated = true;
}

function renderInternships(internships) {
  els.internshipList.textContent = '';
  els.resultCount.textContent = `${internships.length} ${internships.length === 1 ? 'role' : 'roles'}`;

  if (internships.length === 0) {
    setBoardState('empty');
    return;
  }

  for (const item of internships) {
    const card = document.createElement('article');
    card.className = 'card';

    const top = document.createElement('div');
    top.className = 'card-top';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.title;

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.textContent = `${item.id} · ${item.domain} · ${item.location}`;

    titleWrap.appendChild(title);
    titleWrap.appendChild(meta);

    const modeBadge = document.createElement('span');
    modeBadge.className = 'badge';
    modeBadge.textContent = item.mode;

    top.appendChild(titleWrap);
    top.appendChild(modeBadge);

    const skillList = document.createElement('div');
    skillList.className = 'skill-list';
    for (const skill of item.skills || []) {
      const tag = document.createElement('span');
      tag.className = 'skill-tag';
      tag.textContent = skill;
      skillList.appendChild(tag);
    }

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const openings = document.createElement('span');
    openings.className = 'card-meta';
    openings.textContent = `${item.openings} ${item.openings === 1 ? 'opening' : 'openings'}`;

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn btn-outline';
    applyBtn.textContent = 'Apply';
    applyBtn.addEventListener('click', () => {
      els.internshipId.value = item.id;
      els.fullName.focus();
      els.applicationForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    footer.appendChild(openings);
    footer.appendChild(applyBtn);

    card.appendChild(top);
    card.appendChild(skillList);
    card.appendChild(footer);
    els.internshipList.appendChild(card);
  }

  setBoardState('ready');
}

async function fetchInternships({ simulateError = false } = {}) {
  setBoardState('loading');

  const params = new URLSearchParams();
  const q = els.searchInput.value.trim();
  const domain = els.domainFilter.value;
  const mode = els.modeFilter.value;

  if (q) params.set('q', q);
  if (domain) params.set('domain', domain);
  if (mode) params.set('mode', mode);
  if (simulateError) params.set('simulateError', '1');

  const queryString = params.toString();
  const url = `/api/internships${queryString ? `?${queryString}` : ''}`;

  try {
    const res = await fetch(url);
    const payload = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(payload.error || `Request failed with status ${res.status}`);
    }

    const list = Array.isArray(payload.data) ? payload.data : [];
    if (!q && !domain && !mode) {
      populateDropdown(list);
    }
    renderInternships(list);
  } catch (err) {
    setBoardState('error', err.message || 'Network error while loading internships.');
  }
}

async function fetchRecentApplications() {
  try {
    const res = await fetch('/api/applications');
    if (!res.ok) return;
    const payload = await res.json();
    const rows = Array.isArray(payload.data) ? payload.data : [];

    els.recentApplications.textContent = '';
    if (rows.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'muted';
      empty.textContent = 'No applications yet.';
      els.recentApplications.appendChild(empty);
      return;
    }

    for (const row of rows.slice(0, 5)) {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = row.full_name;

      const text = document.createTextNode(` applied for ${row.internship_title} (${row.internship_id})`);
      li.appendChild(strong);
      li.appendChild(text);
      els.recentApplications.appendChild(li);
    }
  } catch {
    // Keep previous recent submissions view on transient network failure
  }
}

function clearFieldErrors() {
  document.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
}

function showFieldErrors(fields = {}) {
  for (const [key, msg] of Object.entries(fields)) {
    const target = document.querySelector(`[data-error-for="${key}"]`);
    if (target) target.textContent = msg;
  }
}

function setFormStatus(type, message) {
  if (!type) {
    els.formStatus.className = 'alert hidden';
    els.formStatus.textContent = '';
    return;
  }
  els.formStatus.className = `alert alert-${type}`;
  els.formStatus.textContent = message;
}

function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateClientForm(data) {
  const errors = {};
  if (!data.internshipId) {
    errors.internshipId = 'Please select an internship role.';
  }
  if (data.fullName.length < 2 || data.fullName.length > 80) {
    errors.fullName = 'Full name must be between 2 and 80 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 120) {
    errors.email = 'Please enter a valid email address.';
  }
  if (data.portfolioUrl && !isSafeHttpUrl(data.portfolioUrl)) {
    errors.portfolioUrl = 'Portfolio URL must start with http:// or https://.';
  }
  if (data.coverNote.length < 20 || data.coverNote.length > 1000) {
    errors.coverNote = 'Cover note must be between 20 and 1000 characters.';
  }
  return errors;
}

els.filterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  fetchInternships();
});

els.domainFilter.addEventListener('change', () => fetchInternships());
els.modeFilter.addEventListener('change', () => fetchInternships());

els.resetFiltersBtn.addEventListener('click', () => {
  els.searchInput.value = '';
  els.domainFilter.value = '';
  els.modeFilter.value = '';
  fetchInternships();
});

els.simulateErrorBtn.addEventListener('click', () => {
  fetchInternships({ simulateError: true });
});

els.retryBtn.addEventListener('click', () => {
  fetchInternships();
});

els.applicationForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors();
  setFormStatus(null);

  const payload = {
    internshipId: els.internshipId.value.trim(),
    fullName: els.fullName.value.trim(),
    email: els.email.value.trim(),
    portfolioUrl: els.portfolioUrl.value.trim(),
    coverNote: els.coverNote.value.trim()
  };

  const clientErrors = validateClientForm(payload);
  if (Object.keys(clientErrors).length > 0) {
    showFieldErrors(clientErrors);
    setFormStatus('error', 'Please fix the highlighted fields before submitting.');
    return;
  }

  els.submitBtn.disabled = true;
  els.submitBtn.textContent = 'Submitting...';

  try {
    const res = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (body.fields) showFieldErrors(body.fields);
      setFormStatus('error', body.error || `Submission failed (HTTP ${res.status}).`);
      return;
    }

    setFormStatus('success', body.message || 'Application submitted successfully!');
    els.applicationForm.reset();
    fetchRecentApplications();
  } catch {
    setFormStatus('error', 'Network error while submitting. Please try again.');
  } finally {
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = 'Submit Application';
  }
});

fetchInternships();
fetchRecentApplications();