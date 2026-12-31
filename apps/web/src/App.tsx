import React, { useEffect, useState } from 'react';
import { AdminPortal } from './pages/AdminPortal';
import { LandingPage } from './pages/LandingPage';
import { LegalSupportPage } from './pages/LegalSupportPage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type RouteKind = 'landing' | 'admin' | 'privacy' | 'support' | 'terms';

function resolveRoute(): RouteKind {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.endsWith('/admin') || hash.startsWith('#/admin') || hash === '#admin') return 'admin';
  if (path.endsWith('/privacy') || hash.startsWith('#/privacy')) return 'privacy';
  if (path.endsWith('/support') || hash.startsWith('#/support')) return 'support';
  if (path.endsWith('/terms') || hash.startsWith('#/terms')) return 'terms';
  return 'landing';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RouteKind>(() => resolveRoute());
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onRouteChange = () => setRoute(resolveRoute());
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
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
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

  if (route === 'privacy' || route === 'support' || route === 'terms') {
    return <LegalSupportPage page={route} onBack={navigateLanding} />;
  }

  return (
    <LandingPage
      onOpenAdmin={navigateAdmin}
      canInstallPwa={Boolean(installEvent)}
      onInstallPwa={() => void handleInstallPwa()}
    />
  );
};
