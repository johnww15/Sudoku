import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ROUTES } from '../constants/routes';
import { AchievementsPage } from '../features/achievements/AchievementsPage/AchievementsPage';
import { AchievementsProvider } from '../features/achievements/AchievementsProvider/AchievementsProvider';
import { Account } from '../pages/Account/Account';
import { Home } from '../pages/Home/Home';
import { Play } from '../pages/Play/Play';
import { SettingsPage } from '../pages/SettingsPage/SettingsPage';
import { Stats } from '../pages/Stats/Stats';
import { InstallProvider } from '../features/pwa/InstallProvider/InstallProvider';
import { UpdateNotice } from '../features/pwa/PwaPrompts/PwaPrompts';
import { SyncProvider } from '../features/sync/SyncProvider/SyncProvider';
import { useApplySettings } from '../features/theme/useApplySettings/useApplySettings';

export function AppRoutes() {
  return (
    <AchievementsProvider>
      <Routes>
        <Route path={ROUTES.home} element={<Home />} />
        <Route path={ROUTES.play} element={<Play />} />
        <Route path={ROUTES.stats} element={<Stats />} />
        <Route path={ROUTES.settings} element={<SettingsPage />} />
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
            <AppRoutes />
          </SyncProvider>
          <UpdateNotice />
        </InstallProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
