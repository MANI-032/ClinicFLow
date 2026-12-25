import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clinicStorage, subscribeToClinicData } from '../services/storage';
import type { WhatsAppAlert } from '../types';

interface WhatsAppContextValue {
  alerts: WhatsAppAlert[];
  unreadCount: number;
  isOpen: boolean;
  latestToast: WhatsAppAlert | null;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  dismissToast: () => void;
  clearAll: () => void;
}

const WhatsAppContext = createContext<WhatsAppContextValue | null>(null);

export function WhatsAppAlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<WhatsAppAlert[]>(() =>
    clinicStorage.listWhatsAppAlerts()
  );
  const [isOpen, setIsOpen] = useState(false);
  const [latestToast, setLatestToast] = useState<WhatsAppAlert | null>(null);

  useEffect(() => {
    const sync = () => {
      setAlerts(clinicStorage.listWhatsAppAlerts());
    };
    return subscribeToClinicData(sync);
  }, []);

  useEffect(() => {
    const handleNewAlert = (event: Event) => {
      const custom = event as CustomEvent<WhatsAppAlert>;
      if (!custom.detail) return;
      setLatestToast(custom.detail);
    };
    window.addEventListener('clinicflow:whatsapp-alert', handleNewAlert);
    return () => window.removeEventListener('clinicflow:whatsapp-alert', handleNewAlert);
  }, []);

  // Auto-dismiss live toast after 4.5s
  useEffect(() => {
    if (!latestToast) return;
    const timer = window.setTimeout(() => {
      setLatestToast((prev) => (prev?.id === latestToast.id ? null : prev));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [latestToast]);

  const openPanel = useCallback(() => {
    setIsOpen(true);
    setLatestToast(null);
    clinicStorage.markAllAlertsRead();
  }, []);

  const closePanel = useCallback(() => {
    setIsOpen(false);
  }, []);

  const togglePanel = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setLatestToast(null);
        clinicStorage.markAllAlertsRead();
      }
      return next;
    });
  }, []);

  const dismissToast = useCallback(() => setLatestToast(null), []);
  const clearAll = useCallback(() => clinicStorage.clearWhatsAppAlerts(), []);

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts]);

  const value = useMemo(
    () => ({
      alerts,
      unreadCount,
      isOpen,
      latestToast,
      openPanel,
      closePanel,
      togglePanel,
      dismissToast,
      clearAll,
    }),
    [alerts, unreadCount, isOpen, latestToast, openPanel, closePanel, togglePanel, dismissToast, clearAll]
  );

  return <WhatsAppContext.Provider value={value}>{children}</WhatsAppContext.Provider>;
}

export function useWhatsAppAlerts(): WhatsAppContextValue {
  const ctx = useContext(WhatsAppContext);
  if (!ctx) {
    throw new Error('useWhatsAppAlerts must be used inside WhatsAppAlertProvider');
  }
  return ctx;
}
