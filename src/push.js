// Push-сповіщення без власного сервера: телефон підписується, а розсилає їх
// GitHub Actions за розкладом (див. scripts/notify.mjs і .github/workflows/notify.yml).

export const VAPID_PUBLIC_KEY = import.meta.env?.VITE_VAPID_PUBLIC_KEY || '';

function b64ToUint8(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function subscribePush(vapidKey) {
  if (!pushSupported()) throw new Error('Push не підтримується. На iPhone спершу додайте додаток на головний екран.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Дозвіл на сповіщення не надано');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(vapidKey) });
  return JSON.stringify(sub.toJSON());
}
