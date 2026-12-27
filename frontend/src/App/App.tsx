import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ROUTES } from '../constants/routes';
import { AchievementsProvider } from '../features/achievements/AchievementsProvider/AchievementsProvider';
import { Appearance } from '../pages/Appearance/Appearance';
import { Account } from '../pages/Account/Account';
import { Home } from '../pages/Home/Home';
import { Play } from '../pages/Play/Play';
import { FirstRun } from '../features/onboarding/FirstRun/FirstRun';
import { PoolRefill } from '../features/game/PoolRefill/PoolRefill';
import { InstallProvider } from '../features/pwa/InstallProvider/InstallProvider';
import { UpdateNotice } from '../features/pwa/PwaPrompts/PwaPrompts';
import { AchievementSync } from '../features/sync/AchievementSync/AchievementSync';
import { PreferencesSync } from '../features/sync/PreferencesSync/PreferencesSync';
import { SyncProvider } from '../features/sync/SyncProvider/SyncProvider';
import { useApplySettings } from '../features/theme/useApplySettings/useApplySettings';

// Fetched when first opened, to keep what the first screen downloads small. The service worker
// caches them with the rest, so they open offline too.
const About = lazy(() =>
  import('../pages/About/About').then((module) => ({ default: module.About })),
);
const AchievementsPage = lazy(() =>
  import('../features/achievements/AchievementsPage/AchievementsPage').then((module) => ({
    default: module.AchievementsPage,
  })),
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const Stats = lazy(() =>
  import('../pages/Stats/Stats').then((module) => ({ default: module.Stats })),
);

/** `children` sit inside the achievements provider, for what only the running app needs. */
export function AppRoutes({ children }: { children?: ReactNode }) {
  return (
    <AchievementsProvider>
      {children}
      <Suspense fallback={null}>
        <Routes>
          <Route path={ROUTES.home} element={<Home />} />
          <Route path={ROUTES.play} element={<Play />} />
          <Route path={ROUTES.stats} element={<Stats />} />
          <Route path={ROUTES.settings} element={<SettingsPage />} />
          <Route path={ROUTES.appearance} element={<Appearance />} />
          <Route path={ROUTES.achievements} element={<AchievementsPage />} />
          <Route path={ROUTES.account} element={<Account />} />
          <Route path={ROUTES.about} element={<About />} />
          <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
        </Routes>
      </Suspense>
    </AchievementsProvider>
  );
}

// React Query takes it that the page opened online. Told otherwise, it notices the connection
// arriving and asks again for what failed, such as who is signed in.
onlineManager.setOnline(navigator.onLine);

// The app works with no connection, so nothing is put on hold for one: a request that needs the
// network fails and is asked again when it returns.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', refetchOnReconnect: true },
    mutations: { networkMode: 'always' },
  },
});

export function App() {
  useApplySettings();
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <InstallProvider>
          <SyncProvider>
            <AppRoutes>
              <AchievementSync />
              <PreferencesSync />
              <PoolRefill />
              <FirstRun />
            </AppRoutes>
          </SyncProvider>
          <UpdateNotice />
        </InstallProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
