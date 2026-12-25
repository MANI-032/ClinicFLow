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
import type { SlotRecoveryResult, WhatsAppAlert } from '../types';

interface WhatsAppContextValue {
  alerts: WhatsAppAlert[];
  unreadCount: number;
  isOpen: boolean;
  latestToast: WhatsAppAlert | null;
  recoveryToast: SlotRecoveryResult | null;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  dismissToast: () => void;
  dismissRecoveryToast: () => void;
  clearAll: () => void;
}

const WhatsAppContext = createContext<WhatsAppContextValue | null>(null);

export function WhatsAppAlertProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<WhatsAppAlert[]>(() =>
    clinicStorage.listWhatsAppAlerts()
  );
  const [isOpen, setIsOpen] = useState(false);
  const [latestToast, setLatestToast] = useState<WhatsAppAlert | null>(null);
  const [recoveryToast, setRecoveryToast] = useState<SlotRecoveryResult | null>(null);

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
    const handleRecovered = (event: Event) => {
      const custom = event as CustomEvent<SlotRecoveryResult>;
      if (!custom.detail) return;
      setRecoveryToast(custom.detail);
    };
    window.addEventListener('clinicflow:whatsapp-alert', handleNewAlert);
    window.addEventListener('clinicflow:slot-recovered', handleRecovered);
    return () => {
      window.removeEventListener('clinicflow:whatsapp-alert', handleNewAlert);
      window.removeEventListener('clinicflow:slot-recovered', handleRecovered);
    };
  }, []);

  useEffect(() => {
    if (!latestToast) return;
    const timer = window.setTimeout(() => {
      setLatestToast((prev) => (prev?.id === latestToast.id ? null : prev));
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [latestToast]);

  useEffect(() => {
    if (!recoveryToast) return;
    const timer = window.setTimeout(() => setRecoveryToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [recoveryToast]);

  const openPanel = useCallback(() => {
    setIsOpen(true);
    setLatestToast(null);
    clinicStorage.markAllAlertsRead();
  }, []);

  const closePanel = useCallback(() => setIsOpen(false), []);

  const togglePanel = useCallback(() => {
    if (!isOpen) {
      setIsOpen(true);
      setLatestToast(null);
      clinicStorage.markAllAlertsRead();
    } else {
      setIsOpen(false);
    }
  }, [isOpen]);

  const dismissToast = useCallback(() => setLatestToast(null), []);
  const dismissRecoveryToast = useCallback(() => setRecoveryToast(null), []);
  const clearAll = useCallback(() => clinicStorage.clearWhatsAppAlerts(), []);

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts]);

  const value = useMemo(
    () => ({
      alerts,
      unreadCount,
      isOpen,
      latestToast,
      recoveryToast,
      openPanel,
      closePanel,
      togglePanel,
      dismissToast,
      dismissRecoveryToast,
      clearAll,
    }),
    [
      alerts,
      unreadCount,
      isOpen,
      latestToast,
      recoveryToast,
      openPanel,
      closePanel,
      togglePanel,
      dismissToast,
      dismissRecoveryToast,
      clearAll,
    ]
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
