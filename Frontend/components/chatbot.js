(() => {
  'use strict';

  const TOBI_AGENT_ID = '019d2db811c17451b1c030c664977762d824';
  const TOBI_EMBED_SRC = `https://cdn.jotfor.ms/agent/embedjs/${TOBI_AGENT_ID}/embed.js`;
  const TOBI_STANDALONE_URL = `https://agent.jotform.com/${TOBI_AGENT_ID}`;
  const STORAGE_OWNER_KEY = 'cn_tobi_active_owner';
  const STORAGE_BACKUP_PREFIX = 'cn_tobi_state_';
  const JOTFORM_KEY_PATTERN = /(jotform|jf[_-]?agent|agent[_-]?session|019d2db811c17451b1c030c664977762d824)/i;

  if (window.__corenestTobiInitialized) {
    return;
  }
  window.__corenestTobiInitialized = true;

  /**
   * Collects host-origin storage keys created by JotForm's embed widget.
   */
  function getJotformStorageSnapshot(storage) {
    const snapshot = {};
    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && !key.startsWith(STORAGE_BACKUP_PREFIX) && JOTFORM_KEY_PATTERN.test(key)) {
          snapshot[key] = storage.getItem(key);
        }
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
    return snapshot;
  }

  /**
   * Clears active JotForm host-origin keys so a different user cannot inherit them.
   */
  function clearActiveJotformStorage() {
    [window.localStorage, window.sessionStorage].forEach(storage => {
      try {
        const keysToRemove = [];
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (key && !key.startsWith(STORAGE_BACKUP_PREFIX) && JOTFORM_KEY_PATTERN.test(key)) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => storage.removeItem(key));
      } catch {
        // Ignore storage access errors
      }
    });
  }

  /**
   * Saves the current owner's JotForm storage keys and restores the incoming owner's keys.
   * Ensures conversation state stays isolated between logged-in users and guests.
   */
  function switchConversationOwner(nextOwner) {
    try {
      const prevOwner = window.localStorage.getItem(STORAGE_OWNER_KEY);
      if (prevOwner && prevOwner !== nextOwner) {
        const backup = {
          local: getJotformStorageSnapshot(window.localStorage),
          session: getJotformStorageSnapshot(window.sessionStorage)
        };
        window.localStorage.setItem(`${STORAGE_BACKUP_PREFIX}${prevOwner}`, JSON.stringify(backup));
        clearActiveJotformStorage();
      }

      if (prevOwner !== nextOwner) {
        const rawRestored = window.localStorage.getItem(`${STORAGE_BACKUP_PREFIX}${nextOwner}`);
        if (rawRestored) {
          const restored = JSON.parse(rawRestored);
          if (restored && typeof restored === 'object') {
            Object.entries(restored.local || {}).forEach(([k, v]) => {
              if (typeof v === 'string') window.localStorage.setItem(k, v);
            });
            Object.entries(restored.session || {}).forEach(([k, v]) => {
              if (typeof v === 'string') window.sessionStorage.setItem(k, v);
            });
          }
        }
        window.localStorage.setItem(STORAGE_OWNER_KEY, nextOwner);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  /**
   * Resolves the current CoreNest session owner ID ('user:<id>' or 'guest')
   * without sending or exposing any private user fields to third-party scripts.
   */
  async function resolveCurrentOwner() {
    try {
      const res = await fetch('/api/me', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (!res.ok) {
        return 'guest';
      }
      const user = await res.json();
      if (user && (typeof user.id === 'number' || typeof user.id === 'string')) {
        return `user_${String(user.id)}`;
      }
      return 'guest';
    } catch {
      return 'guest';
    }
  }

  /**
   * Hooks logout buttons so the active user's chatbot storage is safely isolated
   * before navigating away.
   */
  function bindLogoutCleanup() {
    document.addEventListener('click', event => {
      const logoutBtn = event.target.closest('#cn-logout, #logoutBtn, #logoutButton, #logout');
      if (!logoutBtn) return;

      try {
        const currentOwner = window.localStorage.getItem(STORAGE_OWNER_KEY);
        if (currentOwner && currentOwner !== 'guest') {
          const backup = {
            local: getJotformStorageSnapshot(window.localStorage),
            session: getJotformStorageSnapshot(window.sessionStorage)
          };
          window.localStorage.setItem(`${STORAGE_BACKUP_PREFIX}${currentOwner}`, JSON.stringify(backup));
        }
        clearActiveJotformStorage();
        window.localStorage.setItem(STORAGE_OWNER_KEY, 'guest');
      } catch {
        // Ignore storage access errors
      }
    });
  }

  /**
   * Injects Tobi's JotForm embed script once, preventing duplicate instances.
   */
  function mountTobiScript() {
    const existingScript = document.querySelector(
      `script[data-cn-tobi="true"], script[src*="${TOBI_AGENT_ID}"]`
    );
    const existingContainer = document.querySelector(`[id="JotformAgent-${TOBI_AGENT_ID}"]`);

    if (existingScript || existingContainer) {
      return;
    }

    const script = document.createElement('script');
    script.src = TOBI_EMBED_SRC;
    script.async = true;
    script.dataset.cnTobi = 'true';
    script.onerror = () => {
      console.warn('CoreNest: Unable to load Tobi AI assistant script.');
    };

    (document.head || document.body || document.documentElement).appendChild(script);
  }

  /**
   * Opens Tobi from in-page links marked with data-open-tobi. Clicks the embedded
   * widget's launcher when available, otherwise falls back to Tobi's standalone page.
   */
  function bindOpenTobiLinks() {
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-open-tobi]');
      if (!trigger) return;
      event.preventDefault();

      const container = document.querySelector(`[id="JotformAgent-${TOBI_AGENT_ID}"]`);
      const launcher = container && container.querySelector('button, [role="button"]');
      if (launcher) {
        launcher.click();
        return;
      }
      window.open(TOBI_STANDALONE_URL, '_blank', 'noopener');
    });
  }

  async function initTobi() {
    bindLogoutCleanup();
    bindOpenTobiLinks();
    const owner = await resolveCurrentOwner();
    switchConversationOwner(owner);
    mountTobiScript();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initTobi();
    });
  } else {
    initTobi();
  }
})();
