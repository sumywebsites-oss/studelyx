import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../layouts/AppShell'

const AnswersPage = lazy(() => import('../pages/AnswersPage').then((module) => ({ default: module.AnswersPage })))
const AchievementsPage = lazy(() => import('../pages/AchievementsPage').then((module) => ({ default: module.AchievementsPage })))
const BooksPage = lazy(() => import('../pages/BooksPage').then((module) => ({ default: module.BooksPage })))
const DashboardPage = lazy(() => import('../pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const FavoritesPage = lazy(() => import('../pages/FavoritesPage').then((module) => ({ default: module.FavoritesPage })))
const HistoryPage = lazy(() => import('../pages/HistoryPage').then((module) => ({ default: module.HistoryPage })))
const DownloadsPage = lazy(() => import('../pages/DownloadsPage').then((module) => ({ default: module.DownloadsPage })))
const FocusPage = lazy(() => import('../pages/FocusPage').then((module) => ({ default: module.FocusPage })))
const HomeworkPage = lazy(() => import('../pages/HomeworkPage').then((module) => ({ default: module.HomeworkPage })))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })))
const NewsPage = lazy(() => import('../pages/NewsPage').then((module) => ({ default: module.NewsPage })))
const SchedulePage = lazy(() => import('../pages/SchedulePage').then((module) => ({ default: module.SchedulePage })))
const SearchPage = lazy(() => import('../pages/SearchPage').then((module) => ({ default: module.SearchPage })))
const SettingsPage = lazy(() => import('../pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))
const SubjectsPage = lazy(() => import('../pages/SubjectsPage').then((module) => ({ default: module.SubjectsPage })))
const BookReaderPage = lazy(() => import('../pages/BookReaderPage').then((module) => ({ default: module.BookReaderPage })))
const StatisticsPage = lazy(() => import('../pages/StatisticsPage').then((module) => ({ default: module.StatisticsPage })))
const TeachersPage = lazy(() => import('../pages/TeachersPage').then((module) => ({ default: module.TeachersPage })))
const CommunityPage = lazy(() => import('../pages/CommunityPage').then((module) => ({ default: module.CommunityPage })))
const TrashPage = lazy(() => import('../pages/TrashPage').then((module) => ({ default: module.TrashPage })))

export function StudelyxRoutes() {
  return <Suspense fallback={<div className="loading-screen">Studelyx…</div>}><Routes><Route element={<AppShell />}><Route index element={<DashboardPage />} /><Route path="subjects" element={<SubjectsPage />} /><Route path="books" element={<BooksPage />} /><Route path="books/:bookId" element={<BookReaderPage />} /><Route path="answers" element={<AnswersPage />} /><Route path="schedule" element={<SchedulePage />} /><Route path="homework" element={<HomeworkPage />} /><Route path="homework/focus" element={<FocusPage />} /><Route path="news" element={<NewsPage />} /><Route path="favorites" element={<FavoritesPage />} /><Route path="achievements" element={<AchievementsPage />} /><Route path="statistics" element={<StatisticsPage />} /><Route path="teachers" element={<TeachersPage />} /><Route path="community" element={<CommunityPage />} /><Route path="support" element={<Navigate to="/settings?section=about&support=1" replace />} /><Route path="history" element={<HistoryPage />} /><Route path="trash" element={<TrashPage />} /><Route path="downloads" element={<DownloadsPage />} /><Route path="search" element={<SearchPage />} /><Route path="settings" element={<SettingsPage />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes></Suspense>
}
