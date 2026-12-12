import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { AdminDashboard } from './components/AdminDashboard';
import { ContactModal } from './components/ContactModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { PublicEntryPage } from './components/PublicEntryPage';
import { auth, db } from './lib/firebase';
import { CampaignConfig, DEFAULT_CAMPAIGN_CONFIG } from './types/luckyDraw';

function getInitialRoute(): 'public' | 'admin' {
  if (typeof window === 'undefined') return 'public';
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin') || path.startsWith('/backend') || window.location.hash === '#admin') {
    return 'admin';
  }
  return 'public';
}

function normalizeYouTubeUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  if (url === 'https://www.youtube.com/@gnbmentor') {
    return 'https://www.youtube.com/@gnbmentor.';
  }
  if (url === 'https://www.youtube.com/@gnbmentor/videos') {
    return 'https://www.youtube.com/@gnbmentor./videos';
  }
  return url;
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(getInitialRoute);
  const [adminSection, setAdminSection] = useState<string | undefined>(undefined);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [config, setConfig] = useState<CampaignConfig>(DEFAULT_CAMPAIGN_CONFIG);
  const [contactOpen, setContactOpen] = useState<boolean>(false);
  const csvTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'config'));
        if (active && snap.exists()) {
          const data = snap.data();
          setConfig({
            campaignTitle: String(data.campaignTitle || DEFAULT_CAMPAIGN_CONFIG.campaignTitle),
            prizeName: String(data.prizeName || DEFAULT_CAMPAIGN_CONFIG.prizeName),
            defaultWinnerCount:
              Number(data.defaultWinnerCount) || DEFAULT_CAMPAIGN_CONFIG.defaultWinnerCount,
            registrationOpen:
              typeof data.registrationOpen === 'boolean'
                ? data.registrationOpen
                : DEFAULT_CAMPAIGN_CONFIG.registrationOpen,
            youtubeChannelUrl: normalizeYouTubeUrl(
              data.youtubeChannelUrl ? String(data.youtubeChannelUrl) : undefined,
              DEFAULT_CAMPAIGN_CONFIG.youtubeChannelUrl
            ),
            youtubeVideoUrl: normalizeYouTubeUrl(
              data.youtubeVideoUrl ? String(data.youtubeVideoUrl) : undefined,
              DEFAULT_CAMPAIGN_CONFIG.youtubeVideoUrl
            ),
            facebookPageUrl: String(
              data.facebookPageUrl || DEFAULT_CAMPAIGN_CONFIG.facebookPageUrl
            ),
          });
        }
      } catch {
        // Use defaults if settings/config has not been initialized yet
      }
    };
    void loadConfig();
    return () => {
      active = false;
    };
  }, [route]);

  const handleNavigate = useCallback((nextRoute: 'public' | 'admin', sectionId?: string) => {
    setRoute(nextRoute);
    if (nextRoute === 'admin') {
      setAdminSection(sectionId);
      if (window.location.pathname !== '/admin') {
        window.history.pushState({}, '', '/admin');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      if (sectionId) {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  const handleNavbarPrimary = useCallback(() => {
    if (route === 'public') {
      document.getElementById('entry-form')?.scrollIntoView({ behavior: 'smooth' });
    } else if (csvTriggerRef.current && user) {
      csvTriggerRef.current();
    } else {
      handleNavigate('public');
    }
  }, [route, user, handleNavigate]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#E8EEF5] text-slate-900">
        <Navbar
          activeRoute={route}
          onNavigate={handleNavigate}
          onOpenContact={() => setContactOpen(true)}
          onPrimaryAction={handleNavbarPrimary}
          primaryActionLabel={
            route === 'public' ? 'Enter Draw' : user ? 'Download CSV' : 'Public Form'
          }
        />

        {route === 'public' ? (
          <PublicEntryPage
            config={config}
            onNavigateAdmin={() => handleNavigate('admin')}
            onOpenContact={() => setContactOpen(true)}
          />
        ) : (
          <AdminDashboard
            user={user}
            authReady={authReady}
            config={config}
            activeSection={adminSection}
            onNavigatePublic={() => handleNavigate('public')}
            registerCsvTrigger={(fn) => {
              csvTriggerRef.current = fn;
            }}
          />
        )}

        <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
      </div>
    </ErrorBoundary>
  );
}
