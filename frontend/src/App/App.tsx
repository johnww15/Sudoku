import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ROUTES } from '../constants/routes';
import { AchievementsPage } from '../features/achievements/AchievementsPage/AchievementsPage';
import { AchievementsProvider } from '../features/achievements/AchievementsProvider/AchievementsProvider';
import { Appearance } from '../pages/Appearance/Appearance';
import { Account } from '../pages/Account/Account';
import { Home } from '../pages/Home/Home';
import { Play } from '../pages/Play/Play';
import { SettingsPage } from '../pages/SettingsPage/SettingsPage';
import { Stats } from '../pages/Stats/Stats';
import { InstallProvider } from '../features/pwa/InstallProvider/InstallProvider';
import { UpdateNotice } from '../features/pwa/PwaPrompts/PwaPrompts';
import { AchievementSync } from '../features/sync/AchievementSync/AchievementSync';
import { PreferencesSync } from '../features/sync/PreferencesSync/PreferencesSync';
import { SyncProvider } from '../features/sync/SyncProvider/SyncProvider';
import { useApplySettings } from '../features/theme/useApplySettings/useApplySettings';

/** `children` sit inside the achievements provider, for what only the running app needs. */
export function AppRoutes({ children }: { children?: ReactNode }) {
  return (
    <AchievementsProvider>
      {children}
      <Routes>
        <Route path={ROUTES.home} element={<Home />} />
        <Route path={ROUTES.play} element={<Play />} />
        <Route path={ROUTES.stats} element={<Stats />} />
        <Route path={ROUTES.settings} element={<SettingsPage />} />
        <Route path={ROUTES.appearance} element={<Appearance />} />
        <Route path={ROUTES.achievements} element={<AchievementsPage />} />
        <Route path={ROUTES.account} element={<Account />} />
        <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
      </Routes>
    </AchievementsProvider>
  );
}

const queryClient = new QueryClient();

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
            </AppRoutes>
          </SyncProvider>
          <UpdateNotice />
        </InstallProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
