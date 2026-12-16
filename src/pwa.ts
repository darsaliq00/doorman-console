import { signal } from '@preact/signals';

// Installing the web app as an app. Browsers allow it only over HTTPS (the
// router's tailnet address); on http://doorman.lan none of this runs.

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Set when the browser offers to install the app (Chrome, Edge).
export const installable = signal<InstallEvent | null>(null);

export function startPwa() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext || import.meta.env.DEV) return;
  navigator.serviceWorker.register('/doorman/sw.js', { scope: '/doorman/' }).catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installable.value = e as InstallEvent;
  });
  window.addEventListener('appinstalled', () => { installable.value = null; });
}

export async function install() {
  const e = installable.value;
  if (!e) return;
  await e.prompt();
  await e.userChoice.catch(() => null);
  installable.value = null;
}
