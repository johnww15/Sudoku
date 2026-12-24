import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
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
        <Route path="/" element={<Home />} />
        <Route path="/play" element={<Play />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/achievements" element={<AchievementsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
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
