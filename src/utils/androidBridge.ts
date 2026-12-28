import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initNativeAndroidUI(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setBackgroundColor({ color: '#047857' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Non-fatal on devices where status bar customization is restricted
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if already hidden
  }
}

export function subscribeNetworkStatus(
  onStatusChange: (connected: boolean) => void
): () => void {
  let active = true;
  let removeNativeListener: (() => void) | null = null;

  const handleOnline = () => active && onStatusChange(true);
  const handleOffline = () => active && onStatusChange(false);

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  if (Capacitor.isNativePlatform()) {
    Network.getStatus()
      .then((status) => {
        if (active) onStatusChange(status.connected);
      })
      .catch(() => {
        // Fall back to navigator.onLine
      });

    Network.addListener('networkStatusChange', (status) => {
      if (active) onStatusChange(status.connected);
    })
      .then((handle) => {
        if (!active) {
          handle.remove();
        } else {
          removeNativeListener = () => {
            handle.remove();
          };
        }
      })
      .catch(() => {
        // Ignore listener error
      });
  } else {
    onStatusChange(navigator.onLine);
  }

  return () => {
    active = false;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    removeNativeListener?.();
  };
}

export function subscribeAndroidBackButton(handler: () => boolean): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let active = true;
  let removeFn: (() => void) | null = null;

  CapApp.addListener('backButton', () => {
    const handled = handler();
    if (!handled) {
      CapApp.minimizeApp().catch(() => {
        CapApp.exitApp();
      });
    }
  })
    .then((handle) => {
      if (!active) {
        handle.remove();
      } else {
        removeFn = () => {
          handle.remove();
        };
      }
    })
    .catch(() => {
      // Ignore if plugin unavailable
    });

  return () => {
    active = false;
    removeFn?.();
  };
}
