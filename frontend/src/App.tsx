import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AchievementsPage } from './achievements/AchievementsPage';
import { AchievementsProvider } from './achievements/AchievementsProvider';
import { Home } from './Home';
import { Play } from './Play';
import { SettingsPage } from './SettingsPage';
import { Stats } from './Stats';
import { useApplySettings } from './theme/useApplySettings';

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
      </BrowserRouter>
    </QueryClientProvider>
  );
}
