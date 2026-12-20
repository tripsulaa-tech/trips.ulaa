import { useSyncExternalStore } from 'react';

/**
 * The WhatsApp message drafted for whichever My Account tab is open. The account page sets it as the
 * customer moves between tabs and clears it when they leave, so every "Message us on WhatsApp" button
 * (the one at the bottom of the account and the floating one) opens a chat with a message that fits
 * where they are. Outside the account it stays null and those buttons use their normal message.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

export function setAccountWhatsAppMessage(message: string | null): void {
  if (message === current) return;
  current = message;
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};

export function useAccountWhatsAppMessage(): string | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
