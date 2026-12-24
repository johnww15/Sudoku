import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ROUTES } from './constants/routes';
import { AchievementsPage } from './features/achievements/AchievementsPage';
import { AchievementsProvider } from './features/achievements/AchievementsProvider';
import { Home } from './pages/Home/Home';
import { Play } from './pages/Play/Play';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { Stats } from './pages/Stats/Stats';
import { UpdateNotice } from './features/pwa/PwaPrompts';
import { useApplySettings } from './features/theme/useApplySettings';

export function AppRoutes() {
  return (
    <AchievementsProvider>
      <Routes>
        <Route path={ROUTES.home} element={<Home />} />
        <Route path={ROUTES.play} element={<Play />} />
        <Route path={ROUTES.stats} element={<Stats />} />
        <Route path={ROUTES.settings} element={<SettingsPage />} />
        <Route path={ROUTES.achievements} element={<AchievementsPage />} />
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
        <AppRoutes />
        <UpdateNotice />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
