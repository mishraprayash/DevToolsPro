'use client';

import * as React from 'react';
import { useAppStore } from '@/lib/store/useStore';
import { toast } from '@/components/ui/Toast';
import {
  INACTIVITY_CLEAR_EVENT,
  INACTIVITY_TIMEOUT_MS,
  clearHandoffSessionStorage,
  createInactivityMonitor,
} from '@/lib/utils/inactivity';

const ACTIVITY_EVENTS: readonly (keyof WindowEventMap)[] = [
  'pointerdown',
  'keydown',
  'mousemove',
  'scroll',
  'touchstart',
];

export function InactivityGuard() {
  React.useEffect(() => {
    const handleTimeout = () => {
      useAppStore.getState().clearAllHistory();
      clearHandoffSessionStorage();
      window.dispatchEvent(new CustomEvent(INACTIVITY_CLEAR_EVENT));
      toast({
        type: 'info',
        message: 'Workspace & history cleared after 1 hour of inactivity.',
      });
    };

    const monitor = createInactivityMonitor(handleTimeout, INACTIVITY_TIMEOUT_MS);

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, monitor.recordActivity, { passive: true });
    }

    return () => {
      monitor.stop();
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, monitor.recordActivity);
      }
    };
  }, []);

  return null;
}
