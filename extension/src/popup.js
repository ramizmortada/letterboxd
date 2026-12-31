/* Taste Match popup: explains the feature and lets you see / clear the local cache. */
(() => {
  'use strict';
  const T = globalThis.TasteMatch;
  const A = globalThis.TasteMatchApi;

  const count = document.getElementById('cache-count');
  const help = document.getElementById('cache-help');
  const list = document.getElementById('cache-list');
  const clearBtn = document.getElementById('clear-cache');
  const feedback = document.getElementById('feedback');
  const layoutToggle = document.getElementById('layout-toggle');
  const layoutNote = document.getElementById('layout-note');

  const LAYOUT_KEY = 'tm:layout';

  function sayLayout(message, isError) {
    layoutNote.textContent = message;
    layoutNote.classList.toggle('error', Boolean(isError));
  }

  // The layout setting lives in storage under tm:layout (default on). The content script watches the
  // same key, so open profile tabs switch layout as soon as the checkbox changes.
  function readLayout() {
    try {
      chrome.storage.local.get({ [LAYOUT_KEY]: true }, res => {
        layoutToggle.checked = !(res && res[LAYOUT_KEY] === false);
      });
    } catch {
      layoutToggle.checked = true;
      layoutToggle.disabled = true;
      sayLayout('Layout setting is unavailable here.', true);
    }
  }

  layoutToggle.addEventListener('change', () => {
    const on = layoutToggle.checked;
    try {
      chrome.storage.local.set({ [LAYOUT_KEY]: on }, () => {
        if (chrome.runtime && chrome.runtime.lastError) { sayLayout('Could not save the setting.', true); return; }
        sayLayout(on ? 'Saved. Open profile tabs switch over now.' : 'Saved. Open profile tabs use Letterboxd\'s layout again.');
      });
    } catch {
      sayLayout('Could not save the setting.', true);
    }
  });

  function say(message, isError) {
    feedback.textContent = message;
    feedback.classList.toggle('error', Boolean(isError));
  }

  async function render() {
    let entries = [];
    try { entries = await A.cachedProfiles(); } catch { say('Could not read the local cache.', true); }

    count.textContent = String(entries.length);
    list.replaceChildren();
    if (!entries.length) {
      help.textContent = 'Nothing cached yet. Open a member\'s profile and click the Match stat in the header to compare; both film lists are then kept here.';
      clearBtn.disabled = true;
      return;
    }
    help.textContent = 'Film lists stored in this browser. Each one is re-read from Letterboxd at most once a day.';
    clearBtn.disabled = false;
    const now = Date.now();
    for (const entry of entries) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = '@' + entry.user;
      const when = document.createElement('span');
      when.textContent = T.ago(entry.ts, now);
      li.append(name, when);
      list.append(li);
    }
  }

  clearBtn.addEventListener('click', async () => {
    clearBtn.disabled = true;
    try {
      const removed = await A.clearCache();
      say('Cleared ' + removed + ' cached ' + (removed === 1 ? 'list' : 'lists') + '.');
    } catch {
      say('Could not clear the cache.', true);
    }
    await render();
  });

  readLayout();
  render();
})();
