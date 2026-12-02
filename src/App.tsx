import React, { useState, useEffect, lazy, Suspense } from 'react';
import { LandingPage } from './components/landing/LandingPage';
import { ThemeProvider } from './context/ThemeContext';
import {
  getSessionMode,
  markSessionActive,
  shouldWipeOnStartup,
} from './services/sessionMode';

const AppShell = lazy(() => import('./components/app/AppShell'));

export const App: React.FC = () => {
  const [isWipingSession, setIsWipingSession] = useState<boolean>(() => shouldWipeOnStartup());
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      const hash = window.location.hash.replace('#', '');
      if (pathname === '/app' || hash === '/app' || hash === 'app') {
        return '/app';
      }
    }
    return '/';
  });

  useEffect(() => {
    let isMounted = true;

    if (isWipingSession) {
      markSessionActive();
      import('./services/session')
        .then(({ wipeLocalSession }) => wipeLocalSession())
        .catch((err) => {
          console.warn('Fresh-start session wipe note:', err);
        })
        .finally(() => {
          if (isMounted) {
            setIsWipingSession(false);
          }
        });
    } else if (getSessionMode() === 'fresh') {
      markSessionActive();
    }

    return () => {
      isMounted = false;
    };
  }, [isWipingSession]);

  useEffect(() => {
    const handlePopState = () => {
      const pathname = window.location.pathname;
      const hash = window.location.hash.replace('#', '');
      if (pathname === '/app' || hash === '/app' || hash === 'app') {
        setCurrentPath('/app');
      } else {
        setCurrentPath('/');
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const navigateTo = (path: string) => {
    setCurrentPath(path);
    if (window.location.protocol === 'file:') {
      window.location.hash = path;
    } else {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isWipingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0B0B0B] text-sm text-zinc-700 dark:text-zinc-300">
        Starting fresh session...
      </div>
    );
  }

  return (
    <ThemeProvider>
      {currentPath === '/app' ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0B0B0B] text-sm text-zinc-700 dark:text-zinc-300">
              Loading workspace...
            </div>
          }
        >
          <AppShell onNavigateHome={() => navigateTo('/')} />
        </Suspense>
      ) : (
        <LandingPage onNavigate={navigateTo} />
      )}
    </ThemeProvider>
  );
};

export default App;
