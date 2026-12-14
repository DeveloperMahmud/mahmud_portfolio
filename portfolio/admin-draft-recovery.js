(function () {
  'use strict';

  const VERSION = 1;
  const STORAGE_PREFIX = `mh:cms:draft:v${VERSION}`;
  const OWNER_MARKER = `${STORAGE_PREFIX}:owner`;
  const MAX_DRAFT_BYTES = 1_500_000;
  const SAVE_DELAY = 450;
  const EDITORS = {
    project: { form: '#projectForm', id: '#pid', label: 'project' },
    content: { form: '#contentForm', id: '#cid', label: 'journal entry' }
  };
  const states = new Map();
  const adapters = new Map();
  let owner = '';
  let readyResolve;

  const ready = new Promise((resolve) => { readyResolve = resolve; });

  function hash(value) {
    let output = 2166136261;
    for (const char of String(value || '')) {
      output ^= char.charCodeAt(0);
      output = Math.imul(output, 16777619);
    }
    return (output >>> 0).toString(36);
  }

  function normalizeRecordId(value) {
    const id = String(value || '').trim();
    return id && id !== 'undefined' && id !== 'null' ? id : 'new';
  }

  function storageKey(kind, recordId) {
    return `${STORAGE_PREFIX}:${hash(owner)}:${kind}:${hash(normalizeRecordId(recordId))}`;
  }

  function safeSessionGet(key) {
    try { return window.sessionStorage.getItem(key); } catch { return null; }
  }

  function safeSessionSet(key, value) {
    try {
      if (new Blob([value]).size > MAX_DRAFT_BYTES) return false;
      window.sessionStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }

  function safeSessionRemove(key) {
    try { window.sessionStorage.removeItem(key); } catch { /* Recovery is best-effort. */ }
  }

  function eligibleControl(control, config) {
    if (!control.id || control.matches(':disabled')) return false;
    if (control.matches(config.id)) return false;
    if (control instanceof HTMLInputElement) {
      return !['file', 'password', 'submit', 'button', 'reset', 'image'].includes(control.type);
    }
    return control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement;
  }

  function readControl(control) {
    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      return { type: control.type, value: control.checked };
    }
    if (control instanceof HTMLSelectElement && control.multiple) {
      return { type: 'select-multiple', value: [...control.selectedOptions].map((option) => option.value) };
    }
    return { type: control.tagName.toLowerCase(), value: control.value };
  }

  function writeControl(control, entry) {
    if (!entry || !Object.hasOwn(entry, 'value')) return;
    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      control.checked = Boolean(entry.value);
      return;
    }
    if (control instanceof HTMLSelectElement && control.multiple && Array.isArray(entry.value)) {
      [...control.options].forEach((option) => { option.selected = entry.value.includes(option.value); });
      return;
    }
    control.value = entry.value == null ? '' : String(entry.value);
  }

  function capture(kind) {
    const config = EDITORS[kind];
    const state = states.get(kind);
    if (!config || !state?.form) return null;
    const fields = {};
    state.form.querySelectorAll('input[id], select[id], textarea[id]').forEach((control) => {
      if (eligibleControl(control, config)) fields[control.id] = readControl(control);
    });
    let extra = null;
    try { extra = adapters.get(kind)?.capture?.() ?? null; } catch { extra = null; }
    return { fields, extra };
  }

  function stable(value) {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (value && typeof value === 'object') {
      return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
    }
    return JSON.stringify(value);
  }

  function sameSnapshot(a, b) {
    return stable(a || null) === stable(b || null);
  }

  function setStatus(state, text, tone = '') {
    if (!state.status) return;
    state.status.textContent = text;
    state.status.dataset.tone = tone;
  }

  function updateDirty(kind, shouldSchedule = true) {
    const state = states.get(kind);
    if (!state || state.suspend) return;
    state.dirty = !sameSnapshot(capture(kind), state.baseline);
    if (!state.dirty) {
      clearTimeout(state.timer);
      setStatus(state, 'All changes saved', 'saved');
      return;
    }
    setStatus(state, 'Unsaved changes', 'warning');
    if (shouldSchedule) {
      clearTimeout(state.timer);
      state.timer = window.setTimeout(() => flush(kind), SAVE_DELAY);
    }
  }

  function flush(kind) {
    const state = states.get(kind);
    if (!state?.dirty || !owner) return false;
    const snapshot = capture(kind);
    const payload = JSON.stringify({
      version: VERSION,
      kind,
      recordId: state.recordId,
      savedAt: new Date().toISOString(),
      snapshot
    });
    const stored = safeSessionSet(storageKey(kind, state.recordId), payload);
    setStatus(
      state,
      stored ? 'Session draft saved' : 'Unsaved changes · recovery unavailable',
      stored ? 'saved' : 'danger'
    );
    return stored;
  }

  function readDraft(kind, recordId) {
    if (!owner) return null;
    const raw = safeSessionGet(storageKey(kind, recordId));
    if (!raw) return null;
    try {
      const draft = JSON.parse(raw);
      if (draft?.version !== VERSION || draft.kind !== kind || draft.recordId !== recordId || !draft.snapshot?.fields) return null;
      return draft;
    } catch {
      safeSessionRemove(storageKey(kind, recordId));
      return null;
    }
  }

  function hideRecovery(state) {
    state.banner?.classList.add('hidden');
  }

  function showRecovery(kind) {
    const state = states.get(kind);
    if (!state) return;
    const draft = readDraft(kind, state.recordId);
    if (!draft || sameSnapshot(draft.snapshot, state.baseline)) {
      hideRecovery(state);
      return;
    }
    state.recoveryDraft = draft;
    const time = state.banner.querySelector('[data-draft-time]');
    if (time) {
      const parsed = new Date(draft.savedAt);
      time.textContent = Number.isNaN(parsed.getTime()) ? 'earlier in this tab' : parsed.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    }
    state.banner.classList.remove('hidden');
  }

  function restore(kind) {
    const state = states.get(kind);
    const draft = state?.recoveryDraft;
    if (!state || !draft) return;
    state.suspend = true;
    Object.entries(draft.snapshot.fields || {}).forEach(([id, entry]) => {
      const control = document.getElementById(id);
      if (control && state.form.contains(control) && eligibleControl(control, EDITORS[kind])) writeControl(control, entry);
    });
    try { adapters.get(kind)?.restore?.(draft.snapshot.extra); } catch { /* Keep recoverable form fields even if an optional adapter fails. */ }
    state.suspend = false;
    [...state.form.querySelectorAll('input[id], select[id], textarea[id]')].reverse().forEach((control) => {
      if (eligibleControl(control, EDITORS[kind])) control.dispatchEvent(new Event('input', { bubbles: true }));
    });
    state.dirty = true;
    hideRecovery(state);
    setStatus(state, 'Recovered · save to publish changes', 'warning');
    state.form.querySelector('input:not([type="hidden"]), textarea, select')?.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('admin:draft-restored', { detail: { kind, recordId: state.recordId } }));
  }

  function discardRecovery(kind) {
    const state = states.get(kind);
    if (!state) return;
    safeSessionRemove(storageKey(kind, state.recordId));
    state.recoveryDraft = null;
    hideRecovery(state);
    setStatus(state, state.dirty ? 'Unsaved changes' : 'All changes saved', state.dirty ? 'warning' : 'saved');
  }

  function setContext(kind, recordId) {
    const state = states.get(kind);
    if (!state) return false;
    clearTimeout(state.timer);
    state.recordId = normalizeRecordId(recordId ?? document.querySelector(EDITORS[kind].id)?.value);
    state.baseline = capture(kind);
    state.dirty = false;
    state.recoveryDraft = null;
    setStatus(state, 'All changes saved', 'saved');
    showRecovery(kind);
    return true;
  }

  function markSaved(kind) {
    const state = states.get(kind);
    if (!state) return false;
    clearTimeout(state.timer);
    safeSessionRemove(storageKey(kind, state.recordId));
    state.baseline = capture(kind);
    state.dirty = false;
    state.recoveryDraft = null;
    hideRecovery(state);
    setStatus(state, 'Saved to CMS', 'saved');
    return true;
  }

  function hasDirtyEditors() {
    return [...states.values()].some((state) => state.dirty);
  }

  function confirmLeave(message = 'You have unsaved editor changes. A session draft will remain available in this tab. Leave this screen?') {
    const dirtyKinds = [...states.entries()].filter(([, state]) => state.dirty).map(([kind]) => kind);
    const recoveryStored = dirtyKinds.map(flush).every(Boolean);
    const prompt = recoveryStored
      ? message
      : 'You have unsaved editor changes, and session recovery is unavailable. Leaving this screen may discard them. Leave anyway?';
    const confirmed = window.confirm(prompt);
    if (confirmed) {
      states.forEach((state) => {
        if (!state.dirty) return;
        state.dirty = false;
        setStatus(
          state,
          recoveryStored ? 'Session draft saved' : 'Changes left without recovery',
          recoveryStored ? 'saved' : 'danger'
        );
      });
    }
    return confirmed;
  }

  function buildUi(kind, state) {
    const banner = document.createElement('aside');
    banner.className = 'admin-draft-recovery hidden';
    banner.setAttribute('role', 'status');
    banner.innerHTML = `<div><strong>Unsaved ${EDITORS[kind].label} found</strong><span>A private draft from <time data-draft-time>this session</time> is available for this record.</span></div><div class="admin-draft-recovery__actions"><button type="button" class="admin-btn primary" data-draft-restore>RESTORE DRAFT</button><button type="button" class="admin-btn" data-draft-discard>DISCARD DRAFT</button></div>`;
    banner.querySelector('[data-draft-restore]').addEventListener('click', () => restore(kind));
    banner.querySelector('[data-draft-discard]').addEventListener('click', () => discardRecovery(kind));
    state.form.prepend(banner);
    state.banner = banner;

    const status = document.createElement('span');
    status.className = 'admin-draft-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.textContent = 'All changes saved';
    const actions = [...state.form.querySelectorAll('.admin-actions')].at(-1);
    if (actions) actions.prepend(status);
    else state.form.append(status);
    state.status = status;
  }

  function initEditor(kind) {
    const config = EDITORS[kind];
    const form = document.querySelector(config.form);
    if (!form || states.has(kind)) return;
    const state = {
      form,
      recordId: normalizeRecordId(document.querySelector(config.id)?.value),
      baseline: null,
      dirty: false,
      suspend: false,
      recoveryDraft: null,
      timer: 0,
      banner: null,
      status: null
    };
    states.set(kind, state);
    buildUi(kind, state);
    state.baseline = capture(kind);
    form.addEventListener('input', () => updateDirty(kind));
    form.addEventListener('change', () => updateDirty(kind));
    form.addEventListener('submit', () => {
      flush(kind);
    }, true);
    showRecovery(kind);
  }

  function bindGlobalGuards() {
    window.addEventListener('beforeunload', (event) => {
      if (!hasDirtyEditors()) return;
      [...states.keys()].forEach(flush);
      event.preventDefault();
      event.returnValue = '';
    });

    document.addEventListener('click', (event) => {
      const clearButton = event.target.closest('#clearProject, #clearContent');
      if (clearButton) {
        const kind = clearButton.id === 'clearProject' ? 'project' : 'content';
        const state = states.get(kind);
        if (!state?.dirty) {
          return;
        }
        if (!confirmLeave(`Discard the unsaved ${EDITORS[kind].label} changes? The recovery copy for this record will also be removed.`)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        safeSessionRemove(storageKey(kind, state.recordId));
        state.dirty = false;
        return;
      }

      const navigation = event.target.closest('a[href], .tab[data-tab], [data-maintenance-tab], [data-collection-back], [data-collection-new], [data-quick], [data-dashboard-action], .js-edit, .js-edit-content');
      if (!navigation || !hasDirtyEditors() || navigation.closest('#projectForm, #contentForm')) return;
      if (!confirmLeave()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }

  function syncOwner() {
    const nextOwner = String(document.body?.dataset.panelOwner || '').trim();
    if (!nextOwner || nextOwner === owner) return;
    owner = nextOwner;
    const nextOwnerHash = hash(owner);
    try {
      const previousOwnerHash = window.sessionStorage.getItem(OWNER_MARKER);
      if (previousOwnerHash && previousOwnerHash !== nextOwnerHash) {
        for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
          const key = window.sessionStorage.key(index);
          if (key?.startsWith(`${STORAGE_PREFIX}:`) && key !== OWNER_MARKER) window.sessionStorage.removeItem(key);
        }
      }
      window.sessionStorage.setItem(OWNER_MARKER, nextOwnerHash);
    } catch { /* Unsaved-change guards still work when storage is blocked. */ }
    states.forEach((state, kind) => {
      clearTimeout(state.timer);
      state.dirty = false;
      state.recordId = normalizeRecordId(document.querySelector(EDITORS[kind].id)?.value);
      state.baseline = capture(kind);
      showRecovery(kind);
    });
    readyResolve?.(api);
    readyResolve = null;
  }

  function registerAdapter(kind, adapter) {
    if (!EDITORS[kind] || !adapter || typeof adapter !== 'object') return false;
    adapters.set(kind, adapter);
    const state = states.get(kind);
    if (state && !state.dirty) state.baseline = capture(kind);
    return true;
  }

  function init() {
    Object.keys(EDITORS).forEach(initEditor);
    bindGlobalGuards();
    syncOwner();
    new MutationObserver(syncOwner).observe(document.body, { attributes: true, attributeFilter: ['data-panel-owner'] });
  }

  const api = {
    ready,
    setContext,
    markSaved,
    flush,
    restore,
    discard: discardRecovery,
    registerAdapter,
    canNavigate() { return !hasDirtyEditors() || confirmLeave(); },
    isDirty(kind) { return Boolean(states.get(kind)?.dirty); }
  };
  window.AdminDraftRecovery = api;

  document.addEventListener('admin:draft-context', (event) => setContext(event.detail?.kind, event.detail?.recordId));
  document.addEventListener('admin:draft-saved', (event) => markSaved(event.detail?.kind));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}());
