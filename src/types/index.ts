export type Language = "uk" | "ru" | "en" | "de" | "es";
export type ThemeMode = "dark" | "light" | "system";
export type LockType = "pin" | "password" | "pattern";
export type LockTimeout = "launch" | "5m" | "10m" | "custom";
export type RecoveryMethod = "questions" | "code" | "file";
export type SidebarPosition = "left" | "right" | "top" | "bottom";
export type UserGender = "boy" | "girl" | "unspecified";
export type EducationAgeCategory = "under-5" | "5-6" | "7-10" | "11-13" | "14-17" | "18-19" | "20-plus";
export interface AcademicYearRecord {
  id: string;
  mode: "promote" | "repeat";
  fromYear: number;
  toYear: number;
  fromGrade: number;
  toGrade: number;
  classLetter?: string;
  recordedAt: string;
}
export type PrivacyAudience = "everyone" | "friends" | "nobody";
export type UserPresenceStatus = "online" | "away" | "dnd" | "invisible";
export type DashboardWidgetId = "date" | "time" | "weather" | "streak";
export type DashboardWidgetSize = "small" | "normal" | "large";
export type DashboardDetail = 'auto' | 'minimal' | 'normal' | 'detailed';
export type LessonCountdownStyle = 'classic' | 'ring' | 'minimal';
export type BookCoverStyle = 'flat' | '3d';
export type PageTransition = 'fade' | 'slide' | 'lift' | 'zoom' | 'none';
export type ScrollEffect = 'reveal' | 'progress' | 'parallax' | 'sticky' | 'snap' | 'horizontal';
export interface DashboardCardAppearance {
  scrollEffect?: ScrollEffect;
  pageTransition?: PageTransition;
  countdown: LessonCountdownStyle; books: BookCoverStyle;
  /** Absent in old canvases: inherit the profile's existing clock preferences. */
  clock?: { clockStyle: 'digital' | 'analog' | 'tiles'; timeFormat: '12h' | '24h'; showSeconds: boolean };
}
export type DashboardCustomId = `custom${1|2|3|4|5|6}`;
export interface DashboardCustomWidget { id:DashboardCustomId; title:string; text:string; url:string; }
export type DashboardSectionId = "lesson" | "continue" | "today" | "academic" | "homework" | "stats" | "recent" | "favorites" | DashboardCustomId;
export type DashboardItemId = DashboardWidgetId | DashboardSectionId;
export interface DashboardPlacement {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface DashboardItemStyle {
  contentScale?: number;
  detail?: DashboardDetail;
  rotation?: number;
  locked?: boolean;
  background?: string;
  backgroundOpacity?: number;
  borderOpacity?: number;
  contentOpacity?: number;
  blur?: number;
  shadow?: number;
  glow?: number;
}
export interface DashboardCanvasSettings {
  customWidgets?: DashboardCustomWidget[];
  cards?: DashboardCardAppearance;
  background?: DashboardBackground;
  /** Docked next to the greeting; canvas coordinates remain available for returning. */
  headerWidgets?: DashboardWidgetId[];
  mode: "grid" | "free";
  layerOrder: DashboardItemId[];
  styles: Partial<Record<DashboardItemId, DashboardItemStyle>>;
  collections?: DashboardCollection[];
  blockTemplates?: DashboardBlockTemplate[];
}
export interface DashboardBackground {
  kind: 'none' | 'image' | 'gif' | 'video' | 'aurora' | 'dusk' | 'paper' | 'live-aurora';
  image?: string;
  mediaId?: string;
  poster?: string;
  scope?: 'home' | 'app';
  animate?: boolean;
  fit: 'cover' | 'contain';
  positionX: number;
  positionY: number;
  scale: number;
  blur: number;
  dim: number;
  brightness: number;
  saturation: number;
  overlay: number;
  readable: boolean;
}
export type DashboardSlotTarget = DashboardItemId | 'focus';
export interface DashboardContextRule {
  when: 'before' | 'lesson' | 'break' | 'finished' | 'empty' | 'evening' | 'time';
  target: DashboardSlotTarget;
  from?: number;
  to?: number;
}
export interface DashboardCollection {
  style?: DashboardItemStyle;
  background?: {color:string;opacity:number};
  id: string;
  name: string;
  kind: "group" | "stack" | "container" | "dynamic";
  container?: { columns: number; gap: number; padding: number; heights?: Partial<Record<DashboardItemId,number>>; spans?: Partial<Record<DashboardItemId,number>> };
  items: DashboardItemId[];
  activeItem?: DashboardItemId;
  stack?: { mode: 'manual' | 'cycle' | 'smart'; interval: number; direction: 'horizontal' | 'vertical'; indicators: boolean; animation: 'none' | 'fade' | 'slide'; focus?: boolean; rules?: DashboardContextRule[] };
  /** Original geometry is kept so dissolving a stack can restore separate cards. */
  origins?: Partial<Record<DashboardItemId, DashboardPlacement>>;
  originAnchor?: DashboardPlacement;
}
export interface DashboardBlockTemplate {
  customWidgets?: DashboardCustomWidget[];
  id:string;
  name:string;
  items:DashboardItemId[];
  placements:Partial<Record<DashboardItemId,DashboardPlacement>>;
  styles:Partial<Record<DashboardItemId,DashboardItemStyle>>;
  collection?:DashboardCollection;
}
export interface DashboardLayoutDocument {
  widgetOrder: DashboardWidgetId[];
  hiddenWidgets: DashboardWidgetId[];
  widgetSizes: Partial<Record<DashboardWidgetId, DashboardWidgetSize>>;
  sectionOrder: DashboardSectionId[];
  hiddenSections: DashboardSectionId[];
  sectionSizes: Partial<Record<DashboardSectionId, DashboardWidgetSize>>;
  placements: Partial<Record<DashboardItemId, DashboardPlacement>>;
  canvas?: DashboardCanvasSettings;
}
export interface DashboardLayoutRevision { savedAt: string; layout: DashboardLayoutDocument }
export interface NavigationAppearance {
  navigationOrder: string[];
  navigationGroups: Array<{id:string;name:string;itemPaths:string[]}>;
  navigationHiddenPaths: string[];
  navigationLabels: Record<string,string>;
  sidebarPosition: SidebarPosition;
  sidebarAutoHide: boolean;
}
export interface DashboardLayoutTemplate {
  id: string; name: string; updatedAt: string; layout: DashboardLayoutDocument;
  /** Legacy canvases have only a layout. New designs also keep appearance and navigation. */
  appearance?: import('../services/appearanceThemesModel').AppearanceThemeData;
  navigation?: NavigationAppearance;
  reducedMotion?: boolean;
}
export type AppIconVariant = "classic" | "cloud" | "pixel" | "light";

export interface SecurityQuestion {
  question: string;
  answerHash: string;
}

export interface User {
  /** Local demo data, never a copy of the owner's private school records. */
  testProfile?: {ownerId:string;seedVersion:number};
  id: string;
  name: string;
  avatar: string;
  avatarImage?: string;
  avatarUrl?: string;
  avatarShape?: "circle" | "square";
  birthDate?: string;
  /** Self-declared educational category, used only when no birth date is set. Not age verification. */
  ageCategory?: EducationAgeCategory;
  /** Private learning history; never include in the public profile. */
  academicYearHistory?: AcademicYearRecord[];
  gender?: UserGender;
  birthdayLetter?: string;
  birthdayLetterCreatedAt?: string;
  birthdayLetterOpenYear?: number;
  lastBirthdayCelebratedYear?: number;
  accent: string;
  grade: number;
  classLetter?: string;
  pinHash?: string;
  lockType?: LockType;
  lockTimeout?: LockTimeout;
  lockTimeoutMinutes?: number;
  autoUnlockOnComplete?: boolean;
  lockCredentialHash?: string;
  lockSalt?: string;
  securityQuestions?: SecurityQuestion[];
  recoveryCodeHash?: string;
  recoveryCodeHashes?: string[];
  recoveryFileHash?: string;
  defaultRecoveryMethod?: RecoveryMethod;
  createdAt: string;
  username?: string;
  publicBio?: string;
  publicProfile?: boolean;
  profileBannerColor?: string;
  profileBannerImage?: string;
  profileAccentColor?: string;
  cloudDisplayName?: string;
  cloudAvatar?: string;
  cloudRole?: "user" | "admin" | "owner";
  profileVisibility?: PrivacyAudience;
  statisticsVisibility?: PrivacyAudience;
  lastSeenVisibility?: PrivacyAudience;
  friendRequestVisibility?: PrivacyAudience;
  reputationVisibility?: PrivacyAudience;
  commentVisibility?: PrivacyAudience;
  presenceStatus?: UserPresenceStatus;
  ghostMode?: { enabled: boolean; hideStatus: boolean; hideStatistics: boolean; hideProfile: boolean; blockRequests: boolean; hideNotificationText: boolean };
}

export interface Subject {
  id: string;
  nameUk: string;
  nameRu: string;
  icon: string;
  color: string;
  booksCount: number;
  answersCount: number;
  lastActivity?: string;
  custom?: boolean;
  userId?: string;
  minGrade?: number;
  maxGrade?: number;
  optional?: boolean;
}

export interface GradeEntry {
  id: string;
  userId: string;
  subjectId: string;
  value: number;
  date: string;
  note?: string;
  kind?: GradeKind;
  weight?: 1 | 2 | 3 | 4;
  createdAt: string;
}

export type GradeKind =
  | "regular"
  | "homework"
  | "classwork"
  | "quiz"
  | "test"
  | "control"
  | "semester"
  | "annual";

export interface Book {
  pdfNavigation?: Record<string, import('../services/pdfNavigationModel').PdfNavigationSettings>;
  pdfAnnotations?: Record<string, import('../services/pdfAnnotationsModel').PdfMark[]>;
  id: string;
  userId: string;
  subjectId: string;
  titleUk: string;
  titleRu: string;
  author: string;
  year: number;
  publisher?: string;
  bookLanguage?: string;
  grade: number;
  color: string;
  descriptionUk: string;
  descriptionRu: string;
  coverUrl?: string;
  coverImage?: string;
  coverCropVersion?: number;
  fileId?: string;
  sourceUrl?: string;
  sourceType?: "local" | "downloaded" | "pdf-url" | "web" | "bundled";
  category?: string;
  pageCount: number;
  currentPage: number;
  progress: number;
  lastOpenedAt?: string;
  createdAt?: string;
}

/** A subject notebook. Pages stay local and can optionally reference photos or a printable copy. */
export interface Notebook {
  pdfNavigation?: Record<string, import('../services/pdfNavigationModel').PdfNavigationSettings>;
  paper?: import('../services/notebookPagesModel').NotebookPaper;
  pageMeta?: import('../services/notebookPagesModel').NotebookPageMeta[];
  deletedPages?: import('../services/notebookPagesModel').DeletedNotebookPage[];
  cover?: import('../services/notebookPagesModel').NotebookCover;
  pdfAnnotations?: Record<string, import('../services/pdfAnnotationsModel').PdfMark[]>;
  id: string;
  userId: string;
  subjectId: string;
  title: string;
  kind: "digital" | "photo" | "printed";
  description?: string;
  pages: string[];
  fileIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GdzSource {
  id: string;
  userId: string;
  name: string;
  baseUrl: string;
  provider:
    "gdzonline" | "vshkole" | "shkola-in-ua" | "obozrevatel" | "generic";
  catalogUrl?: string;
  brandColor?: string;
  enabled: boolean;
  builtIn?: boolean;
  createdAt: string;
}

export interface GdzBook {
  id: string;
  userId: string;
  sourceId: string;
  subjectId: string;
  bookId?: string;
  title: string;
  author?: string;
  sourceUrl: string;
  imageBaseUrl?: string;
  pageCount?: number;
  displayMode?: "pages" | "exercises" | "external";
  catalogEntry?: boolean;
  editionKey?: string;
  resourceKind?: "textbook" | "workbook";
  createdAt: string;
}

export interface Answer {
  id: string;
  userId: string;
  subjectId: string;
  bookId?: string;
  exercise: string;
  page?: number;
  conditionUk: string;
  conditionRu: string;
  answer: string;
  stepsUk: string[];
  stepsRu: string[];
  explanationUk: string;
  explanationRu: string;
  note?: string;
  attachmentIds?: string[];
  createdAt: string;
  viewedAt?: string;
  updatedAt?: string;
}

export interface Bookmark {
  id: string;
  userId: string;
  bookId: string;
  page: number;
  title: string;
  createdAt: string;
}

export interface Favorite {
  id: string;
  userId: string;
  entityType: "book" | "answer" | "page" | "note" | "homework";
  entityId: string;
  title: string;
  titleRu?: string;
  subtitle?: string;
  subtitleRu?: string;
  createdAt: string;
}

export interface Note {
  id: string;
  userId: string;
  entityType: "book" | "answer" | "lesson" | "general";
  entityId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  userId: string;
  type: "book" | "page" | "answer" | "bookmark" | "search" | "homework" | "navigation" | "unlock" | "session" | "settings";
  entityId?: string;
  title: string;
  titleRu?: string;
  detail?: string;
  detailRu?: string;
  createdAt: string;
}

export type NotificationHistoryType = "lesson" | "homework" | "news" | "achievement" | "grade" | "system";

export interface NotificationHistoryEntry {
  id: string;
  userId: string;
  type: NotificationHistoryType;
  title: string;
  body: string;
  sourceKey: string;
  actionPath?: string;
  read: boolean;
  createdAt: string;
}

export interface DebtReminderPreferences {
  enabled: boolean;
  everyDays: 1 | 3 | 7;
  time: string;
  minimumAgeDays: 0 | 3 | 7 | 14;
  /** Optional intraday series. Missing/zero preserves the existing daily digest. */
  intervalMinutes?: 0 | 30 | 60 | 120;
  /** Total reminders in a series; zero means no count limit. */
  repeatCount?: number;
}

export interface OverlayStyle {
  cardColor?: string;
  dim?: number;
  hideHomework?: boolean;
  hideNotices?: boolean;
  cards?: Array<{ id:string; title:string; text:string }>;
}
export interface UserSettings {
  overlayStyle?: OverlayStyle;
  shortcuts?: Partial<import('../services/appShortcuts').ShortcutPreferences>;
  bookOrder?: string[];
  librarySort?: 'manual' | 'recent' | 'added' | 'title' | 'progress' | 'pages-desc' | 'pages-asc' | 'year-desc' | 'year-asc';
  answerFolders?: { id: string; name: string; answerIds: string[] }[];
  settingsLayouts?: import('../services/settingsLayoutModel').SettingsLayouts;
  trashRetentionDays?: number;
  id: string;
  userId: string;
  language: Language;
  theme: ThemeMode;
  fontFamily?: string;
  fontVariant?: "normal" | "bold" | "italic" | "oblique";
  /** Readability preset; does not alter Windows ClearType or replace the selected font. */
  fontRendering?: "balanced" | "legible";
  fontSize: "small" | "normal" | "large";
  uiScale?: number;
  reducedMotion: boolean;
  seasonalDecorations?: boolean;
  seasonalEffects?: boolean;
  weekStartsOn: 0 | 1;
  showSaturday: boolean;
  timeFormat: "12h" | "24h";
  showSeconds?: boolean;
  clockStyle?: "digital" | "analog" | "tiles";
  lessonNotifications: boolean;
  /** Selected minutes before a lesson ends; absent/empty means disabled. */
  lessonEndReminderMinutes?: number[];
  homeworkNotifications: boolean;
  debtReminders?: DebtReminderPreferences;
  /** Local date of the last committed digest; preserves frequency across restarts/backups. */
  debtReminderLastDate?: string;
  /** Local scheduled minute committed atomically with the digest; not OS delivery confirmation. */
  debtReminderLastSlot?: string;
  debtReminderSeriesCount?: number;
  newsNotifications: boolean;
  notificationMinutes: number;
  notificationSound?: boolean;
  discordRichPresence?: boolean;
  interfaceSounds?: boolean;
  interfaceSoundVolume?: number;
  interfaceSoundSet?: import('../services/soundSets').SoundSet;
  homeAudio?: import('../services/homeAudio').HomeAudioSettings;
  savedSoundSets?: import('../services/soundSets').SavedSoundSet[];
  appearanceThemes?: import('../services/appearanceThemesModel').AppearanceTheme[];
  customLogoData?: string;
  customLogoName?: string;
  showCountdown: boolean;
  schedulePlannerVisible?: boolean;
  scheduleViewMode?: ScheduleView;
  homeworkView?: HomeworkView;
  breakNotifications?: boolean;
  lessonBellSound?: boolean;
  lessonBellAnimation?: boolean;
  lessonTimerMode?: 'remaining' | 'elapsed' | 'both';
  lessonSounds?: LessonSoundPreferences;
  schedulePreferences?: SchedulePreferences;
  subjectMaterials?: Record<string, LessonMaterial[]>;
  activeBellScheduleId: string;
  setupComplete?: boolean;
  defaultSourcesEnabled?: boolean;
  bundledBooksEnabled?: boolean;
  hiddenSubjectIds?: string[];
  subjectCatalogVersion?: number;
  accentColor?: string;
  quickColors?: string[];
  recentColors?: string[];
  gradientEnabled?: boolean;
  gradientStart?: string;
  gradientEnd?: string;
  surfaceColor?: string;
  customFontName?: string;
  customFontData?: string;
  customBootImage?: string;
  customBootEnabled?: boolean;
  navigationOrder?: string[];
  navigationGroups?: Array<{ id: string; name: string; itemPaths: string[] }>;
  navigationHiddenPaths?: string[];
  navigationLabels?: Record<string, string>;
  sidebarPosition?: SidebarPosition;
  sidebarAutoHide?: boolean;
  unlockedAchievements?: Record<string, string>;
  calculatorUses?: number;
  academicYearStartYear?: number;
  lastSemesterCelebratedKey?: string;
  lastVacationCelebratedKey?: string;
  visitDates?: string[];
  currentStreak?: number;
  longestStreak?: number;
  streakFreezes?: number;
  streakFreezesUsed?: number;
  freezeRewardMilestones?: number[];
  dashboardWidgetOrder?: DashboardWidgetId[];
  dashboardHiddenWidgets?: DashboardWidgetId[];
  dashboardWidgetSizes?: Partial<Record<DashboardWidgetId, DashboardWidgetSize>>;
  dashboardSectionOrder?: DashboardSectionId[];
  dashboardHiddenSections?: DashboardSectionId[];
  dashboardSectionSizes?: Partial<Record<DashboardSectionId, DashboardWidgetSize>>;
  dashboardPlacements?: Partial<Record<DashboardItemId, DashboardPlacement>>;
  dashboardLayoutVersion?: number;
  dashboardLayoutMode?: "compact" | "custom";
  dashboardCanvas?: DashboardCanvasSettings;
  dashboardLayoutHistory?: DashboardLayoutRevision[];
  dashboardLayoutTemplates?: DashboardLayoutTemplate[];
  dashboardLayoutUpdatedAt?: string;
  cornerRadius?: number;
  appIconVariant?: AppIconVariant;
  updateSnoozedVersion?: string;
  updateSnoozedUntil?: string;
}

export interface FileRecord {
  id: string;
  userId: string;
  name: string;
  type: string;
  size: number;
  data: Blob;
  createdAt: string;
}

export interface SyncAccount {
  id: string;
  userId: string;
  serverUrl: string;
  accountId: string;
  email: string;
  displayName: string;
  token: string;
  profileId: string;
  revision: number;
  lastLocalHash: string;
  lastSyncedAt?: string;
  autoSync: boolean;
  deviceId?: string;
}

export type SpaceRole = "owner" | "teacher" | "student";
export type NewsType =
  "announcement" | "lesson-change" | "bell-change" | "homework";

export interface StudySpace {
  id: string;
  userId: string;
  name: string;
  type: "class" | "family";
  role: SpaceRole;
  inviteCode?: string;
  memberCount: number;
  createdAt: string;
}

export interface NewsItem {
  id: string;
  userId: string;
  spaceId: string;
  type: NewsType;
  title: string;
  body: string;
  authorName: string;
  payload: {
    date?: string;
    lessonNumber?: number;
    startTime?: string;
    endTime?: string;
    imageData?: string;
  };
  createdAt: string;
  read: boolean;
  appliedAt?: string;
}

export interface ClassSubgroup {
  id: string;
  userId: string;
  name: string;
  color: string;
  subjectIds?: string[];
  joined?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Classmate {
  id: string;
  userId: string;
  fullName: string;
  subgroupIds: string[];
  note: string;
  photoUrl?: string;
  birthDate?: string;
  gender?: UserGender;
  email?: string;
  phone?: string;
  hideSurname?: boolean;
  hidePatronymic?: boolean;
  createdAt: string;
}

export interface Teacher {
  id: string;
  userId: string;
  fullName: string;
  position?: string;
  photoUrl?: string;
  subjectIds: string[];
  classroom: string;
  email: string;
  phone: string;
  note: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  birthDate?: string;
  gender?: UserGender;
  hideSurname?: boolean;
  hidePatronymic?: boolean;
}

export interface Schedule {
  id: string;
  userId: string;
  name: string;
  active: boolean;
  createdAt: string;
}

export type ScheduleView = 'day' | 'cards' | 'table' | 'week' | 'timeline' | 'compact';
export type LessonSoundId = 'bell' | 'chime' | 'soft' | 'custom' | 'off';
export interface LessonSoundPreferences {
  start: LessonSoundId; end: LessonSoundId; break: LessonSoundId; volume: number;
  quiet: boolean; quietHours: boolean; quietStart: string; quietEnd: string;
  custom?: { name: string; mime: string; dataUrl: string };
}
export interface LessonMaterial { id: string; title: string; bookId?: string; page?: number; url?: string; }
export interface SchedulePreferences {
  days: number[]; firstDay: number; maxLessons: number; lessonMinutes: number; breakMinutes: number;
  showTeacher: boolean; showRoom: boolean; showNumber: boolean; showMaterials: boolean;
  showHomework: boolean; showOnline: boolean; showColor: boolean; showEmpty: boolean; showMeals: boolean;
  density: 'normal' | 'small'; views: Partial<Record<'desktop' | 'tablet' | 'mobile', ScheduleView>>;
  bellView: 'table' | 'cards' | 'timeline' | 'compact';
  bellViews?: Partial<Record<'desktop' | 'tablet' | 'mobile', 'table' | 'cards' | 'timeline' | 'compact'>>;
  meals: { id: string; title: string; days: number[]; startTime: string; endTime: string }[];
}
export interface ScheduleLesson {
  materials?: LessonMaterial[];
  replaceSubjectMaterials?: boolean;
  id: string;
  scheduleId: string;
  userId: string;
  dayOfWeek: number;
  lessonNumber: number;
  subjectId: string;
  teacher: string;
  classroom: string;
  bellPeriodId: string;
  color: string;
  note: string;
  online: boolean;
  onlineUrl: string;
  /** School meal is scheduled for the break after this lesson. */
  meal?: boolean;
  mealNote?: string;
  isActive: boolean;
}

export interface BellSchedule {
  id: string;
  userId: string;
  nameUk: string;
  nameRu: string;
  active: boolean;
  dayOfWeek?: number;
  shift?: 1 | 2;
}

export interface BellPeriod {
  id: string;
  userId: string;
  templateId: string;
  lessonNumber: number;
  startTime: string;
  endTime: string;
}

export interface ScheduleException {
  /** This occurrence is self-study: keep it in the timetable, skip live signals/join. */
  asynchronous?: boolean;
  actual?: boolean;
  actualRunning?: boolean;
  actualLessonId?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
  actualEndConfirmed?: boolean;
  actualUpdatedAt?: string;
  id: string;
  userId: string;
  date: string;
  lessonNumber: number;
  type: "cancelled" | "replacement" | "changed" | "extra";
  originalSubjectId?: string;
  replacementSubjectId?: string;
  classroom?: string;
  teacher?: string;
  startTime?: string;
  endTime?: string;
  note: string;
}

export type HomeworkStatus = "pending" | "progress" | "done" | "none" | "archived";
export type HomeworkView = "list" | "cards" | "compact" | "expanded";

export interface Homework {
  id: string;
  userId: string;
  subjectId: string;
  bookId?: string;
  answerId?: string;
  assignedDate: string;
  dueDate: string;
  dueTime?: string;
  /** A confirmed occurrence, not a deadline that rolls forward as time passes. */
  dueRule?: { kind: 'next-lesson'; after: string; lessonId: string; date: string; time: string };
  kind?: 'homework' | 'classwork';
  page?: number;
  exercise?: string;
  /** Optional v2 fields: old records are read without a destructive migration. */
  title?: string;
  pages?: string;
  paragraphs?: string;
  links?: Array<{ id: string; title: string; url: string }>;
  debtDisposition?: 'hidden' | 'cancelled' | 'not-required' | 'submitted';
  externalInstructions?: string;
  description: string;
  descriptionRu?: string;
  status: HomeworkStatus;
  attachments: string[];
  personalNote: string;
  lessonNumber?: number;
  origin?: "manual" | "microsoft-teams";
  externalId?: string;
  externalSubmissionId?: string;
  externalUrl?: string;
  externalClassName?: string;
  externalStatus?: string;
  externalDueDateTime?: string;
  externalUpdatedAt?: string;
}

export interface SchoolCalendarDay {
  id: string;
  userId: string;
  date: string;
  type:
    "holiday" | "vacation" | "weekend" | "remote" | "shortened" | "no-lessons";
  title: string;
  bellScheduleId?: string;
}

export type SchoolEventType =
  | "vacation"
  | "holiday"
  | "exam"
  | "school"
  | "personal";

export interface SchoolEvent {
  id: string;
  userId: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
  type: SchoolEventType;
  color?: string;
  createdAt: string;
}

export interface MoodEntry {
  id: string;
  userId: string;
  date: string;
  mood: 1 | 2 | 3 | 4 | 5;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export type DayStateType = "before" | "lesson" | "break" | "finished" | "empty";

export interface ResolvedLesson extends ScheduleLesson {
  /** Local date of this occurrence; weekly templates deliberately have no date. */
  occurrenceDate?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
  actualRecord?: ScheduleException;
  subject?: Subject;
  startTime: string;
  endTime: string;
  exception?: ScheduleException;
}

export interface DayState {
  type: DayStateType;
  current?: ResolvedLesson;
  next?: ResolvedLesson;
  minutesLeft?: number;
  at?: number;
  pendingEnd?: boolean;
}
