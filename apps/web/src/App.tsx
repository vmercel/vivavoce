import React, { useEffect, useState } from 'react';
import { AdminPortal } from './pages/AdminPortal';
import { LandingPage } from './pages/LandingPage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isAdminLocation(): boolean {
  return (
    window.location.pathname.endsWith('/admin') ||
    window.location.hash.startsWith('#/admin') ||
    window.location.hash === '#admin'
  );
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'landing' | 'admin'>(() =>
    isAdminLocation() ? 'admin' : 'landing'
  );
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onRouteChange = () => {
      setRoute(isAdminLocation() ? 'admin' : 'landing');
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const navigateAdmin = () => {
    window.location.hash = '#/admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateLanding = () => {
    if (window.location.pathname.endsWith('/admin')) {
      window.history.pushState({}, '', './');
    }
    window.location.hash = '';
    setRoute('landing');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleInstallPwa = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  if (route === 'admin') {
    return <AdminPortal onBackToLanding={navigateLanding} />;
  }

  return (
    <LandingPage
      onOpenAdmin={navigateAdmin}
      canInstallPwa={Boolean(installEvent)}
      onInstallPwa={() => void handleInstallPwa()}
    />
  );
};
