import { useEffect, useRef, useState } from 'react';
import './CookieConsent.css';

const STORAGE_KEY = 'moojic.cookie-consent';
const POLICY_VERSION = '1';
const MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
const MAX_TIMEOUT_MS = 2_147_483_647;

interface Choice {
  analytics: boolean;
  timestamp: number;
  policyVersion: string;
}

function readChoice(): Choice | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const choice = JSON.parse(raw) as Partial<Choice> | null;
    if (!choice || choice.policyVersion !== POLICY_VERSION || typeof choice.analytics !== 'boolean'
      || typeof choice.timestamp !== 'number' || !Number.isFinite(choice.timestamp)) return null;
    const age = Date.now() - choice.timestamp;
    if (age < 0 || age >= MAX_AGE_MS) return null;
    return { analytics: choice.analytics, timestamp: choice.timestamp, policyVersion: POLICY_VERSION };
  } catch {
    return null;
  }
}

export default function CookieConsent() {
  const [choice, setChoice] = useState(readChoice);
  const [analytics, setAnalytics] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const preferences = useRef<HTMLButtonElement>(null);
  const sessionOnly = useRef(false);

  useEffect(() => {
    window.moojicAnalytics?.setConsent(choice?.analytics === true);
    if (!choice) return;
    const expires = choice.timestamp + MAX_AGE_MS;
    let timer: number | undefined;
    function checkExpiry() {
      const remaining = expires - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(checkExpiry, Math.min(remaining, MAX_TIMEOUT_MS));
        return;
      }
      window.moojicAnalytics?.setConsent(false);
      setChoice(null);
    }
    checkExpiry();
    return () => window.clearTimeout(timer);
  }, [choice]);

  useEffect(() => {
    function restoreChoice() {
      if (sessionOnly.current) return;
      const saved = readChoice();
      window.moojicAnalytics?.setConsent(saved?.analytics === true);
      setChoice(saved);
      setAnalytics(saved?.analytics === true);
    }
    function syncChoice(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) restoreChoice();
    }
    function restoreAfterBack(event: PageTransitionEvent) {
      if (event.persisted) restoreChoice();
    }
    window.addEventListener('storage', syncChoice);
    window.addEventListener('pageshow', restoreAfterBack);
    return () => {
      window.removeEventListener('storage', syncChoice);
      window.removeEventListener('pageshow', restoreAfterBack);
    };
  }, []);

  function save(allowed: boolean) {
    const next = { analytics: allowed, timestamp: Date.now(), policyVersion: POLICY_VERSION };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      sessionOnly.current = false;
    } catch {
      // An explicit decision still applies to this visit when storage is unavailable.
      sessionOnly.current = true;
    }
    window.moojicAnalytics?.setConsent(allowed);
    setChoice(next);
    dialog.current?.close();
    window.requestAnimationFrame(() => preferences.current?.focus());
  }

  function openPreferences() {
    setAnalytics(choice?.analytics === true);
    dialog.current?.showModal();
  }

  return (
    <>
      {choice ? (
        <button className="cookie-consent-reopen" type="button" ref={preferences} onClick={openPreferences}>
          Cookie preferences
        </button>
      ) : (
        <section className="cookie-consent-banner" aria-labelledby="cookie-consent-title">
          <h2 id="cookie-consent-title">Cookie preferences</h2>
          <p>Essential cookies keep the site working. Optional analytics help us understand how people use Moojic.</p>
          <div className="cookie-consent-actions">
            <button type="button" onClick={() => save(true)}>Accept All</button>
            <button type="button" onClick={() => save(false)}>Reject All</button>
            <button className="cookie-consent-customize" type="button" onClick={openPreferences}>
              Customize Preferences
            </button>
          </div>
        </section>
      )}

      <dialog className="cookie-consent-dialog" ref={dialog} aria-labelledby="cookie-preferences-title">
        <h2 id="cookie-preferences-title">Customize Preferences</h2>
        <div className="cookie-consent-category">
          <div><strong>Strictly necessary</strong><p>Keep the website and your preferences working.</p></div>
          <span>Always active</span>
        </div>
        <div className="cookie-consent-category">
          <div>
            <label htmlFor="cookie-consent-analytics"><strong>Analytics</strong></label>
            <p id="cookie-consent-analytics-description">Allow Google Analytics to measure how people use the site.</p>
          </div>
          <input
            id="cookie-consent-analytics"
            type="checkbox"
            checked={analytics}
            aria-describedby="cookie-consent-analytics-description"
            onChange={(event) => setAnalytics(event.target.checked)}
          />
        </div>
        <div className="cookie-consent-actions">
          <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" onClick={() => save(analytics)}>Save Preferences</button>
        </div>
      </dialog>
    </>
  );
}
