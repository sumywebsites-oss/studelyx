import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { HOSTED_WEB } from '../services/hostedWeb'
import { HostedServiceNotice } from '../components/HostedWebFeature'
import { AppShell } from '../layouts/AppShell'
import { AnswersPage } from '../pages/AnswersPage'
import { AchievementsPage } from '../pages/AchievementsPage'
import { BookReaderPage } from '../pages/BookReaderPage'
import { BooksPage } from '../pages/BooksPage'
import { DashboardPage } from '../pages/DashboardPage'
import { DownloadsPage } from '../pages/DownloadsPage'
import { FavoritesPage } from '../pages/FavoritesPage'
import { HistoryPage } from '../pages/HistoryPage'
import { HomeworkPage } from '../pages/HomeworkPage'
import { FocusPage } from '../pages/FocusPage'
import { NewsPage } from '../pages/NewsPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SchedulePage } from '../pages/SchedulePage'
import { SearchPage } from '../pages/SearchPage'
import { SettingsPage } from '../pages/SettingsPage'
import { SubjectsPage } from '../pages/SubjectsPage'
import { StatisticsPage } from '../pages/StatisticsPage'
import { TeachersPage } from '../pages/TeachersPage'
import { CommunityPage } from '../pages/CommunityPage'
import { TrashPage } from '../pages/TrashPage'

function WebAwareSettings() {
  const [params] = useSearchParams()
  if (HOSTED_WEB && ['connections','sync'].includes(params.get('section') ?? '')) return <HostedServiceNotice/>
  return <SettingsPage/>
}

export function StudelyxRoutes() {
  return <Routes><Route element={<AppShell />}><Route index element={<DashboardPage />} /><Route path="subjects" element={<SubjectsPage />} /><Route path="books" element={<BooksPage />} /><Route path="books/:bookId" element={<BookReaderPage />} /><Route path="answers" element={<AnswersPage />} /><Route path="schedule" element={<SchedulePage />} /><Route path="homework" element={<HomeworkPage />} /><Route path="homework/focus" element={<FocusPage />} /><Route path="news" element={<NewsPage />} /><Route path="favorites" element={<FavoritesPage />} /><Route path="achievements" element={<AchievementsPage />} /><Route path="statistics" element={<StatisticsPage />} /><Route path="teachers" element={<TeachersPage />} /><Route path="community" element={HOSTED_WEB ? <HostedServiceNotice/> : <CommunityPage />} /><Route path="support" element={<Navigate to="/settings?section=about&support=1" replace />} /><Route path="history" element={<HistoryPage />} /><Route path="trash" element={<TrashPage />} /><Route path="downloads" element={<DownloadsPage />} /><Route path="search" element={<SearchPage />} /><Route path="settings" element={<WebAwareSettings />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes>
}
