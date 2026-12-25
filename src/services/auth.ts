import { clinicStorage } from './storage';

const AUTH_SESSION_KEY = 'clinicflow.v1.admin_unlocked';

export function isAdminAuthenticated(): boolean {
  try {
    return window.sessionStorage.getItem(AUTH_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function verifyAdminPin(enteredPin: string): boolean {
  const { adminPin } = clinicStorage.getSettings();
  const matches = enteredPin.trim() === (adminPin || '1234');
  if (matches) {
    try {
      window.sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
    } catch {
      // Ignore storage restriction
    }
  }
  return matches;
}

export function lockAdminSession(): void {
  try {
    window.sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore storage restriction
  }
}
