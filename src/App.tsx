import { FoodServiceScreen } from './components/FoodServiceScreen';
import { FoodServiceVisitScreen, FoodServiceOutbox } from './components/FoodServiceVisitScreen';
import { FactoryVisitScreen, VisitOutbox, visitButton } from './components/FactoryVisitScreen';
import './components/MashgiachBoard.css';
import { filterChipClass, FilterCheck } from './lib/filterChip';
import { venueShifts as clientVenueShifts, resolveTaskShift, shiftPeopleOccurrenceDay, sortShiftsByStart, validShiftFilter, rememberedShiftFilter, shiftFilterCounts, matchesShiftFilter, NO_SHIFT_FILTER } from './lib/shifts';
import { saveTaskBatch } from './lib/taskForm';
import { activeFilterChips, clearActiveFilter, type FilterDefaults, type FilterState } from './lib/activeFilters';
import { ActiveFilters } from './components/ActiveFilters';
import type { Shift } from './types';
import { taskWithOccurrenceTimes as taskWithShiftTimes, tasksVisibleOnOccurrence as tasksVisibleOnShift, taskOccursToday } from './lib/taskOccurrences';
import { shiftSortProjection, restoreShiftWindows, shiftDisplayWeekday } from './lib/shiftTaskDay';
import { AgencyLogoSheet } from './components/AgencyLogoSheet';
import { AgencySettingsSheet } from './components/AgencySettingsSheet';
import { clearLogoCache, isLogoFeatureOn, useAgencyLogo, validRev, withFreshAgencyFields } from './lib/agencyLogo';
import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { PhoneNav, getPhoneNavState } from './components/PhoneNav';
import { venueStorageKey, eligibleVenuesFor, resolveVenue } from './lib/venueSelection';
import { defaultScreen, forgetSavedScreens, isRestrictedSheet, pendingOnAnswer, pendingOnInteraction, pendingOnScreen, readSavedScreen, saveScreen, sheetAllowed, startPendingRestore, type PendingRestore, type SavedScreen } from './lib/screenMemory';
import { socketVenueScope, scopeListToVenue, inVenueScope } from './lib/socketVenueScope';
import { VenueSwitcherSheet } from './components/VenueSwitcherSheet';
import { AgencySwitcherSheet } from './components/AgencySwitcherSheet';
import { afterCheckInWithPhoto, checkInPhotoTooLarge, CHECKIN_PHOTO_TOO_LARGE } from './components/CheckInPhoto';
import { MergeAccountsSheet } from './components/MergeAccountsSheet';
import { fetchMemberships, Membership } from './lib/memberships';
import { AgencyDashboard } from './components/AgencyDashboard';
import { Header } from './components/Header';
import { StatsProgressBar } from './components/StatsProgressBar';
import { initialTaskView, readPhoneTaskView, rememberPhoneTaskView, type TaskViewMode } from './lib/taskViewPref';
import { OwnerAuditBanner } from './components/OwnerAuditBanner';
import { TaskFilterBar } from './components/TaskFilterBar';
import { TaskTableView } from './components/TaskTableView';
import { applyChecklistResponse, recordTaskState, type TaskVersionState } from './components/TaskChecklist';
import { TaskCardView } from './components/TaskCardView';
import { MashgiachBoard } from './components/MashgiachBoard';
import { usesMashgiachBoard } from './lib/mashgiachBoard';
import { TaskModal } from './components/TaskModal';
import { HistoryLogModal } from './components/HistoryLogModal';
import { LoginPage } from './components/LoginPage';
import { KioskLogin } from './components/KioskLogin';
import { KioskTaskPanel } from './components/KioskTaskPanel';
import { UpdatesBell } from './components/UpdatesBell';
import { KioskPrivateNotice } from './components/KioskPrivateNotice';
import { PushPrompt } from './components/PushPrompt';
import { PUSH_CHANGED_EVENT, getPushSetup, pushSupported, syncPushQuietly, turnOnPush as turnOnPushHere, type PushState } from './lib/push';
import { pushPromptKind, pushPromptDismissedThisOpen, dismissPushPromptForThisOpen } from './lib/pushPrompt';
import { UpdatesSheet, announcementCanDelete } from './components/UpdatesSheet';
import { UrgentBanner } from './components/UrgentBanner';
import { Announcements } from './components/Announcements';
import { HandoffNotes } from './components/HandoffNotes';
import { useUpdatesCenter } from './components/UpdatesCenter';
import { AlertsTab } from './components/AlertsTab';
import { ReadersPanel } from './components/Receipts';
import type { UpdatesContext } from './lib/updates';
import { KioskPairing } from './components/KioskPairing';
import { KioskQrScreen } from './components/KioskQrScreen';
import { KioskQrPhone } from './components/KioskQrPhone';
import { TabletSignInSheet } from './components/TabletSignInSheet';
import { isKqrPath, kqrCodeFromPath, readCanUseTabletSignIn, readPendingKqr, savePendingKqr, clearPendingKqr } from './lib/kioskQr';
import { KioskDevicesModal } from './components/KioskDevicesModal';
import { KioskSetupGuideModal } from './components/KioskSetupGuideModal';
import { KioskLockGuideModal } from './components/KioskLockGuideModal';
import { detectKioskDevice, type KioskDeviceFamily } from './lib/kioskGuide';
import { BookOpen, Check as KioskPairCheck } from 'lucide-react';
import { initialAuthView, isInstalledApp } from './lib/homeRoute';
import { HomeLandingBoundary } from './components/HomeLandingBoundary';
// The public home page is its own lazily loaded file (JS + CSS): a signed-in
// person, a kiosk tablet or an agency address never downloads it.
const HomeLanding = lazy(() => import('./components/home/HomeLanding'));
// The welcome page on an agency's own address (its own lazy file, like the home page).
const AgencyWelcome = lazy(() => import('./components/welcome/AgencyWelcome'));
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { InstallCard } from './components/InstallCard';
import { usePWAInstall } from './hooks/usePWAInstall';
import { appMarkedInstalled, installCardPath, installCardSnoozed, isIOSDevice, isIOSSafari, isStandalone } from './lib/installCard';
import { PasskeyOffer } from './components/PasskeyOffer';
import { PasskeysModal } from './components/PasskeysModal';
import { clearPasswordSignInMark, currentAccountId, hasPasskeyForThisAddress, isPhoneLike, listPasskeys, offerDismissed, platformPasskeyAvailable, takePasswordSignInMark } from './lib/passkeys';
import { TeamModal } from './components/TeamModal';
import { PoolModal, POOL_UPDATED_EVENT } from './components/PoolPanel';
import { OwnerTeamSheet } from './components/OwnerTeamSheet';
import { CreateVenueModal } from './components/CreateVenueModal';
import { VenuesDirectoryModal } from './components/VenuesDirectoryModal';
import { EventsModal } from './components/EventsModal';
import { CreateEventModal } from './components/CreateEventModal';
import { CopyEventDialog } from './components/CopyEventDialog';
import { ConfirmModal } from './components/ConfirmModal';
import { VenueTabs } from './components/VenueTabs';
import { InspectionOverdueBanner } from './components/InspectionOverdueBanner';
import { FactoriesScreen } from './components/FactoriesScreen';
import { AgencyEventsScreen } from './components/AgencyEventsScreen';
import { SHOW_FACTORY_AUDIT } from './lib/features';
import { signoffUndoBy, signoffUndoTitle, SIGNOFF_UNDO_TEXT } from './lib/signoffUndo';
import { taskCategories } from './lib/utils';
import { taskAppliesOn, sortTasksByTime, groupTasksByDay, taskIsForViewer, seesOnlyOwnTasks } from './lib/taskDay';
import { toggleCategory, matchesCategories, pruneCategories, countTaskCategories } from './lib/categoryFilter';
import { isMyTask } from './lib/myTasks';
import { DEFAULT_TIME_ZONE, isValidTimeZone, venueTimeZone, weekdayIn, workDateIn, minutesIn } from './lib/workday';
import { FactoryAuditHubModal } from './components/FactoryAuditHubModal';
import { InvitePage } from './components/InvitePage';
import { ResetPage } from './components/ResetPage';
import { isResetPath, readResetToken } from './lib/resetLinks';
import type { AddMemberInput, AddMemberInvite } from './components/AddMemberForm';
import { PASSWORD_SET_TOAST, fullInviteLink, inviteLinkOrigin, isInvitePath, readInviteToken } from './lib/invites';
import { Task, TaskStatus, User, UserRole, DailySnapshot, ServerBroadcastMessage, Venue, KosherEvent } from './types';
import { realtimeSocket } from './lib/socketClient';
import { testFirestoreConnection } from './lib/firebaseClient';
import { Building2, MapPin, ShieldCheck, Plus, ExternalLink, Calendar, Sparkles, Factory } from 'lucide-react';
import { canUserFillTasks, canUserAssignTasks, canSeeTask, getRoleLabel, isVenueOwnerLike, ownerMayAddManager } from './lib/permissions';
import { refreshCustomCategories } from './lib/categoryStyle';
import { apiFetch, apiWrite, clearSession, endServerSession, getSessionToken, setSessionToken, observeVersion, versionFromResponse, loadStaleDrafts, discardStaleDraft, StaleDraft, getKioskDevice, clearKioskDevice, startCookieSession, endSessionForKioskEntry, syncCookieSession, isCookieSession } from './lib/api';
import { noVenueMessage, NO_VENUE_TEXT, VENUE_LOADING_TEXT, VENUE_LOAD_FAILED_TEXT } from './lib/venueRemoved';
import { venueListKey, deliveredVenueListKey, venueListPending, venueRetryDelayMs, VENUE_LOAD_TIMEOUT_MS } from './lib/venueLoad';
import { forgetSignedInUserForKiosk, isKioskEntryUrl, stripKioskEntryFromUrl } from './lib/kioskSetup';
import { effectiveViewportWidth } from './lib/desktopMode';
import { SITE_REFUSED_EVENT, sharedOriginFor, siteRefusalAction, useSite, type SiteRefusal, type SiteRefusalEvent, homePageAllowed } from './lib/site';
import { SiteRefusedScreen } from './components/SiteRefusedScreen';
import { END_DATE_TEXT, dayWords, lastDayOf, nextEndMs, noteServerNow, serverNowMs, venueLeftOwnScope, withOwnScope, withoutEndedVenues, ymdIn, zoneForVenue } from './lib/venueEndDates';

const DEFAULT_USERS: User[] = [
  { id: 'usr_admin', agencyId: 'agency-hkc', agencyName: 'Hartford Kashrut Commission (HKC)', agencyShortCode: 'HKC', agencySeal: 'Glatt Kosher & Mehadrin Kashrut', email: 'kenan@hartfordkashrut.org', name: 'Kenan (Admin)', role: 'admin', avatarColor: '#3b82f6', permissions: { canFillTasks: true, canAssignTasks: true } },
];

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme_mode');
      if (saved) return saved === 'dark';
      return false; // default to the day theme (Don, Oct 20 2026)
    }
    return false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme_mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme_mode', 'light');
    }
  }, [darkMode]);

  // Current User state (supports sign out to null). The app always opens on
  // the public landing page first — a saved session is offered as
  // Session: restore the logged-in user on refresh so the dashboard opens
  // directly instead of dropping back to the landing page.
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (typeof window !== 'undefined') {
      // Kiosk entry (?kiosk=1) never starts as the person signed in before
      // (Don, Oct 26: it opened as the admin with End shift). The stored keys
      // are cleared by the kiosk block below, after the server sign-out.
      if (isKioskEntryUrl(window.location.search)) return null;
      const saved = localStorage.getItem('current_user');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {}
      }
    }
    return null;
  });

  // Which public screen is showing: the home page or the sign-in form. The
  // installed home-screen app opens on the sign-in form (lib/homeRoute.ts).
  const [authView, setAuthView] = useState<'landing' | 'auth'>(initialAuthView);

  // ---- Kiosk mode: shared wall tablet ----
  // Activated via ?kiosk=1 (persisted in localStorage so it survives reloads).
  // A tablet is paired to ONE venue: with no stored device credential it
  // shows the pairing screen; once paired it shows that venue's PIN screen.
  // There is no venue picker and no ?venue= parameter any more.
  const [kioskMode, setKioskMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('kiosk') === '0') {
        // Best-effort self-unpair BEFORE the stored credential is cleared.
        if (getKioskDevice()) {
          void apiFetch('/api/kiosk/device/unpair', { method: 'POST' }).catch(() => {});
        }
        localStorage.removeItem('kiosk_mode');
        localStorage.removeItem('kiosk_venue_id');
        clearKioskDevice();
        return false;
      }
      if (params.get('kiosk') === '1') {
        localStorage.setItem('kiosk_mode', '1');
        localStorage.removeItem('kiosk_venue_id');
        // Kiosk is a clean slate — clear any existing user session so the
        // tablet doesn't leak the previous user's agency context.
        // 11a-c: the session behind it is ended on the server too (token or
        // cookie), so a sign-in cookie cannot carry the previous user in.
        endSessionForKioskEntry();
        // Every signed-in key (current_user too), so a reload cannot bring the
        // previous person back.
        forgetSignedInUserForKiosk();
        forgetSavedScreens();
        // A later reload must not enter again (it would sign out staff on the paired kiosk).
        stripKioskEntryFromUrl();
        return true;
      }
      localStorage.removeItem('kiosk_venue_id');
      return localStorage.getItem('kiosk_mode') === '1';
    } catch {
      return false;
    }
  });
  const [kioskDevice, setKioskDeviceState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('kiosk') === '0') return null;
      return getKioskDevice();
    } catch {
      return null;
    }
  });
  const [kioskSetupGuideOpen, setKioskSetupGuideOpen] = useState(false);
  const [kioskLockGuideOpen, setKioskLockGuideOpen] = useState(false);
  const [kioskLockGuideDevice, setKioskLockGuideDevice] = useState<KioskDeviceFamily>();
  const [postPairPrompt, setPostPairPrompt] = useState<{ venueName: string | null } | null>(null);
  const isKiosk = kioskMode;

  useEffect(() => {
    if (isKiosk && kioskDevice && !currentUser) return;
    if (postPairPrompt) {
      setPostPairPrompt(null);
      setKioskLockGuideOpen(false);
    }
  }, [isKiosk, kioskDevice, currentUser, postPairPrompt]);
  // Don 2026-10-27: a refresh puts back the main screen the person was on (lib/screenMemory.ts). Never on the kiosk.
  const [restoredScreen] = useState<SavedScreen>(() => (isKiosk ? defaultScreen(null) : readSavedScreen(currentUser)));
  const [adminHome, setAdminHome] = useState(() => !isKiosk && currentUser?.role === 'admin' && restoredScreen.view === 'home');
  const [adminHomeReloadKey, setAdminHomeReloadKey] = useState(0);
  const leaveHomeThen = (fn: () => void) => () => {
    if (adminHome) {
      setAdminHome(false);
      return;
    }
    fn();
  };
  const openAgencyHome = () => {
    setAdminHome(true);
    setAdminHomeReloadKey((key) => key + 1);
  };

  // If the server ever answers KIOSK_UNPAIRED, api.ts clears the stored
  // device and dispatches this event — drop back to the pairing screen.
  useEffect(() => {
    const onUnpaired = () => setKioskDeviceState(null);
    window.addEventListener('shutfey:kiosk-unpaired', onUnpaired);
    return () => window.removeEventListener('shutfey:kiosk-unpaired', onUnpaired);
  }, []);

  const exitKioskMode = async () => {
    // Best-effort self-unpair while the device credential is still stored
    // (apiFetch attaches it as the X-Kiosk-Device header).
    if (getKioskDevice()) {
      try {
        await apiFetch('/api/kiosk/device/unpair', { method: 'POST' });
      } catch {
        // ignore — leaving kiosk mode must not be blocked by the network
      }
    }
    clearKioskDevice();
    setKioskDeviceState(null);
    setKioskMode(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('kiosk_mode');
      localStorage.removeItem('kiosk_venue_id');
    }
    // Leaving kiosk mode opens the sign-in form (not the home page).
    setAuthView('auth');
  };
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'signup'>('login');

  // Keep the render-path category colors in sync with this user's saved
  // custom categories ("Other" entries) — on login, logout, and switch.
  useEffect(() => {
    refreshCustomCategories(currentUser?.email);
  }, [currentUser?.email]);

  // Persist the session only while authenticated. The public landing page
  // intentionally starts with currentUser === null, so this must NOT clear
  // the saved session — logout and "Use a different account" remove it
  // explicitly in their own handlers.

  // 11a-c: check the sign-in at start (GET /api/auth/me on the cookie) and
  // move a stored token, now and after every new sign-in, to the cookie.
  useEffect(() => startCookieSession(), []);

  // Domains PR B (plan 2g/2h): the site this page is on (GET /api/site) and a
  // "not on this address" refusal (WRONG_SITE / SITE_NOT_SET_UP) from any call.
  const site = useSite();
  const siteAgency = site?.site === 'agency' ? site.agency : null;
  const [siteRefusal, setSiteRefusal] = useState<SiteRefusal | null>(null);
  const siteLeaveRef = useRef(false);
  useEffect(() => {
    const onSiteRefused = (event: Event) => {
      const detail = (event as CustomEvent<SiteRefusalEvent | undefined>).detail;
      const action = siteRefusalAction(detail, !!currentUser);
      if (action === 'ignore' || !detail) return;
      setSiteRefusal({ code: detail.code, sharedOrigin: detail.sharedOrigin });
      // This device's refused sign-in was cleared by apiFetch: leave the signed-in
      // screens (no server sign-out). A signed-out call's refusal keeps any sign-in.
      if (action === 'leave') {
        siteLeaveRef.current = true;
        try { handleLogout(); } finally { siteLeaveRef.current = false; }
      }
    };
    window.addEventListener(SITE_REFUSED_EVENT, onSiteRefused);
    return () => window.removeEventListener(SITE_REFUSED_EVENT, onSiteRefused);
  }, [currentUser]);

  // Expired/revoked token: any API 401 drops back to the login screen.
  useEffect(() => {
    const onUnauthorized = (event: Event) => {
      if (currentUser) {
        // 12a-c: on a kiosk, a person whose time at this venue ended goes back
        // to the name list with one plain line; the tablet stays paired.
        const code = (event as CustomEvent<{ code?: string } | undefined>).detail?.code;
        if (isKiosk && code === 'KIOSK_SESSION_ENDED') {
          kioskSessionEndedRef.current();
          return;
        }
        handleLogout();
        showToast('Your session expired. Please sign in again.');
      }
    };
    window.addEventListener('shutfey:unauthorized', onUnauthorized);
    return () => window.removeEventListener('shutfey:unauthorized', onUnauthorized);
  }, [currentUser]);

  // Kiosk auto-logout: 5 minutes of no touches returns the tablet to the PIN screen.
  useEffect(() => {
    if (!isKiosk || !currentUser) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        handleLogout();
        showToast('Signed out for inactivity.');
      }, 5 * 60 * 1000);
    };
    arm();
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel'];
    events.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, arm));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isKiosk, currentUser?.id]);

  useEffect(() => {
    if (typeof window !== 'undefined' && currentUser) {
      localStorage.setItem('current_user', JSON.stringify(currentUser));
      realtimeSocket.sendPresence(currentUser.email, currentUser.name);
    }
  }, [currentUser]);

  // Main tasks & history states
  const [taskState, setTaskState] = useState<TaskVersionState>(() => ({ tasks: [], versions: new Map() }));
  const tasks = taskState.tasks;
  const setTasks = useCallback((update: Task[] | ((tasks: Task[], versions: ReadonlyMap<string, number>) => Task[]), version?: number) => {
    setTaskState((previous) => recordTaskState(previous,
      typeof update === 'function' ? update(previous.tasks, previous.versions) : update, version));
  }, []);
  const [tasksLoadedGeneration, setTasksLoadedGeneration] = useState(-1);
  const [shiftsByVenue, setShiftsByVenue] = useState<Record<string, Shift[]>>({});
  const [historyLogs, setHistoryLogs] = useState<DailySnapshot[]>([]);
  const [knownUsers, setKnownUsers] = useState<User[]>(DEFAULT_USERS);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(false);
  const [activeWorkersCount, setActiveWorkersCount] = useState<number>(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Stale-client drafts: writes rejected with 428 STALE_CLIENT are preserved
  // here (see src/lib/api.ts). After the required refresh, the banner below
  // offers to re-apply each draft with a fresh version — never silently lost.
  const [staleDrafts, setStaleDrafts] = useState<StaleDraft[]>(() => loadStaleDrafts());
  useEffect(() => {
    const refresh = () => setStaleDrafts(loadStaleDrafts());
    window.addEventListener('shutfey:stale-draft', refresh);
    return () => window.removeEventListener('shutfey:stale-draft', refresh);
  }, []);

  const handleReapplyDraft = async (draft: StaleDraft) => {
    const result = await apiWrite(draft.endpoint, {
      method: draft.method as any,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft.body),
    });
    if (result.ok) {
      discardStaleDraft(draft.key);
      setStaleDrafts(loadStaleDrafts());
      showToast('Change re-applied successfully.');
      // Reload so the freshly saved change renders from server state.
      window.location.reload();
    } else {
      showToast(result.error || 'Could not re-apply the change.');
    }
  };

  const handleDiscardDraft = (draft: StaleDraft) => {
    discardStaleDraft(draft.key);
    setStaleDrafts(loadStaleDrafts());
  };

  // Venues state
  const [venues, setVenues] = useState<Venue[]>([]);
  // NOVENUE: the scope the venue list was last delivered for (venueLoad.ts),
  // whether the last load failed, and a retry tick.
  const [venuesLoadedKey, setVenuesLoadedKey] = useState<string | null>(null);
  const [venuesLoadFailed, setVenuesLoadFailed] = useState(false);
  const [venuesRetry, setVenuesRetry] = useState(0);
  const venuesFailures = useRef(0);
  const [currentVenueId, setCurrentVenueId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(currentUser ? venueStorageKey(currentUser) : 'selected_venue_id');
    }
    return null;
  });
  const agencyLogoSrc = useAgencyLogo({ userId: currentUser?.id, agencyId: currentUser?.agencyId || 'agency-hkc', rev: currentUser?.agencyLogoRev });
  const [isAgencyLogoOpen, setIsAgencyLogoOpen] = useState(false);
  // QA2 #27: admin agency settings sheet (name, phone, time zone).
  const [isAgencySettingsOpen, setIsAgencySettingsOpen] = useState(false);
  const [isVenueSwitcherOpen, setIsVenueSwitcherOpen] = useState(false);
  const [isVenuesDirectoryOpen, setIsVenuesDirectoryOpen] = useState(false);
  const [isCreateVenueOpen, setIsCreateVenueOpen] = useState(false);
  const [isDemoCleared, setIsDemoCleared] = useState(false);

  // Filters & View modes
  const [searchQuery, setSearchQuery] = useState('');
  // Category chips: several can be picked at once (AND); [] = all categories.
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const changeCategory = useCallback((cat: string) => setSelectedCategories((prev) => toggleCategory(prev, cat)), []);
  const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'mine' | 'pending' | 'completed'>(() => {
    // Mashgichim open straight onto the tasks designated for them
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('current_user') : null;
      if (saved) {
        const u = JSON.parse(saved);
        if (u && (u.role === 'mashgiach' || u.role === 'worker')) return 'mine';
      }
    } catch {}
    return 'all';
  });
  // D4b: phones (< 640 px) open on cards unless the person picked the table on a phone
  // (remembered); 640–767 opens on cards and 768+ on the table, as before.
  const [viewMode, setViewMode] = useState<TaskViewMode>(() =>
    initialTaskView(typeof window !== 'undefined' ? effectiveViewportWidth() : 1024, readPhoneTaskView())
  );
  const changeViewMode = (mode: TaskViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') rememberPhoneTaskView(mode, effectiveViewportWidth());
  };
  // Kiosk only (D3a): the kiosk list is the default; table and cards stay one tap away.
  const [kioskView, setKioskView] = useState<'list' | 'table' | 'cards'>('list');
  const [dayView, setDayView] = useState<'today' | 'all'>('today');

  // Modals
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  // 12a-c (RV2): the venue the task editor was opened for (the task's own
  // venue, else the venue on screen when a new task was started).
  const [taskEditorVenueId, setTaskEditorVenueId] = useState<string | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(restoredScreen.sheet === 'history');
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  // 11b-c: Face ID / passkeys.
  const [isPasskeysOpen, setIsPasskeysOpen] = useState(false);
  const [passkeyMenu, setPasskeyMenu] = useState(false);
  const [passkeyOfferFor, setPasskeyOfferFor] = useState<string | null>(null);
  const [freshInstallFor, setFreshInstallFor] = useState<string | null>(null);
  const [passkeyCheckFor, setPasskeyCheckFor] = useState<string | null>(null);
  const [passkeyOfferPending, setPasskeyOfferPending] = useState(false);
  const pwaInstall = usePWAInstall();
  const [installCardOpenFor, setInstallCardOpenFor] = useState<string | null>(null);
  const installWindow = useRef<{ userId: string; until: number } | null>(null);
  const installGate = !!freshInstallFor && freshInstallFor === currentUser?.id && !isKiosk && !passkeyOfferPending && passkeyCheckFor === currentUser?.id && !passkeyOfferFor;
  const installEnv = useMemo(() => {
    if (!installGate) return null;
    try {
      if (typeof window === 'undefined') return null;
      const ua = window.navigator?.userAgent ?? '';
      return {
        fresh: true, kiosk: false, phone: isPhoneLike(), standalone: pwaInstall.isInstalled || isStandalone(),
        installedMark: appMarkedInstalled(), snoozed: installCardSnoozed(),
        hasPrompt: pwaInstall.isInstallable, ios: isIOSDevice(ua), iosSafari: isIOSSafari(ua),
      };
    } catch { return null; }
  }, [installGate, pwaInstall.isInstalled, pwaInstall.isInstallable]);
  // PUSHALWAYS (Don, Oct 29): on a phone, quietly make sure this phone can get
  // the alerts meant for this person (never asks), then offer one tap to
  // turn them on where the phone has not allowed them yet. Never on a kiosk.
  const [pushSetup, setPushSetup] = useState<{ forUser: string; state: PushState } | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushDismissedFor, setPushDismissedFor] = useState<string | null>(null);
  const [pushFailedFor, setPushFailedFor] = useState<string | null>(null);
  const pushUserId = currentUser?.id || '';
  const pushUserEmail = currentUser?.email || '';
  useEffect(() => {
    // Phones only (review PARV1): a desktop browser is never subscribed unasked.
    if (!pushUserId || isKiosk || !isPhoneLike()) return;
    let live = true;
    // Only the newest read may update the banner, and never a stale one (review PARV6).
    let seq = 0;
    const take = (n: number) => (r: { state: PushState; stale?: boolean }) => { if (live && n === seq && !r.stale) setPushSetup({ forUser: pushUserId, state: r.state }); };
    void syncPushQuietly(pushUserEmail, pushUserId, () => live).then(take(++seq));
    const onChange = () => { void getPushSetup(pushUserId).then(take(++seq)); };
    window.addEventListener(PUSH_CHANGED_EVENT, onChange);
    return () => { live = false; window.removeEventListener(PUSH_CHANGED_EVENT, onChange); };
  }, [pushUserId, pushUserEmail, isKiosk]);
  const turnOnPush = async () => {
    if (pushBusy || !pushUserId) return;
    setPushBusy(true);
    setPushFailedFor(null);
    const uid = pushUserId;
    const { result, setup } = await turnOnPushHere(pushUserEmail, uid);
    setPushBusy(false);
    // Server-confirmed (review PARV3); a superseded/stale answer is not shown — the newer action's announce repaints (PARV6).
    if (result === 'superseded' || setup.stale) return;
    if (result === 'denied') {
      dismissPushPromptForThisOpen(uid);
      setPushDismissedFor(uid);
    }
    if (result === 'failed') setPushFailedFor(uid);
    setPushSetup({ forUser: uid, state: setup.state });
  };
  // 10g: the agencies under this login (several = "Switch agency" in the menu).
  // Read for the signed-in phone session, including a restored one; never on a kiosk.
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [isAgencySwitcherOpen, setIsAgencySwitcherOpen] = useState(false);
  // 10M part 2: merge two accounts (phone session only; the Header is not on a kiosk).
  const [isMergeAccountsOpen, setIsMergeAccountsOpen] = useState(false);
  const currentUserRowId = currentUser?.id || null;
  useEffect(() => {
    if (isKiosk || !currentUserRowId) { setMemberships([]); setIsAgencySwitcherOpen(false); setIsMergeAccountsOpen(false); return; }
    let active = true;
    void fetchMemberships(getSessionToken()).then((list) => {
      if (active) setMemberships(list || []);
    });
    return () => { active = false; };
  }, [isKiosk, currentUserRowId]);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  // 12b-c: owners open the Pool from their menu (admins/coordinators use the Team tab).
  const [isPoolOpen, setIsPoolOpen] = useState(false);
  const [isOwnerTeamOpen, setIsOwnerTeamOpen] = useState(false);
  // Item 10i: Phase C (invite-only adds) for the admin's own agency, as the
  // server reports it. Read at sign-in and again each time Add member or New
  // venue opens; null (not known) keeps today's forms.

  // Item 10i: the public invite page (/invite#t=…), read once when the app opens.
  const [invitePage, setInvitePage] = useState(() => typeof window !== 'undefined' && isInvitePath(window.location.pathname));
  const [inviteToken] = useState(() => (typeof window !== 'undefined' ? readInviteToken(window.location.hash) : null));
  // 10L: the public reset page (/reset#t=…), read once when the app opens.
  const [resetPage, setResetPage] = useState(() => typeof window !== 'undefined' && isResetPath(window.location.pathname));
  const [resetToken] = useState(() => (typeof window !== 'undefined' ? readResetToken(window.location.hash) : null));
  // Kiosk QR sign-in (client): the tablet-link page /k/<code>. The code is kept
  // for this tab only (sessionStorage, while the person signs in) and the
  // address bar shows /k. Not on a kiosk tablet.
  const [kqrPage, setKqrPage] = useState(() => {
    if (typeof window === 'undefined' || !isKqrPath(window.location.pathname)) return false;
    const code = kqrCodeFromPath(window.location.pathname);
    try { window.history.replaceState(null, '', kioskMode ? '/' : '/k'); } catch { /* ignore */ }
    if (kioskMode) return false;
    if (code) savePendingKqr(code);
    return true;
  });
  const [kqrCode, setKqrCode] = useState<string | null>(() => (kqrPage ? readPendingKqr() : null));
  /** "Sign in to a tablet" (scanner) / "Tablets you're signed in on": open on which view, or closed. */
  const [tabletSheet, setTabletSheet] = useState<null | 'scan' | 'tablets'>(null);
  const firstRunBusy = passkeyOfferPending || passkeyCheckFor !== currentUser?.id
    || !!passkeyOfferFor || !!installCardOpenFor || kqrPage || !!tabletSheet
    || !!(installGate && installEnv && installCardPath(installEnv));
  const pushPrompt = useMemo(() => {
    try {
      const ua = typeof window === 'undefined' ? '' : window.navigator?.userAgent ?? '';
      return pushPromptKind({
        signedIn: !!pushUserId,
        kiosk: isKiosk,
        phone: isPhoneLike(),
        supported: pushSupported(),
        state: pushSetup && pushSetup.forUser === pushUserId ? pushSetup.state : null,
        ios: isIOSDevice(ua),
        standalone: pwaInstall.isInstalled || isStandalone(),
        dismissed: pushDismissedFor === pushUserId || pushPromptDismissedThisOpen(pushUserId),
        firstRunBusy,
      });
    } catch { return null; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushUserId, isKiosk, pushSetup, pwaInstall.isInstalled, firstRunBusy, pushDismissedFor]);
  useEffect(() => {
    if (!freshInstallFor || freshInstallFor !== currentUser?.id || isKiosk) {
      installWindow.current = null;
      setInstallCardOpenFor(null);
      return;
    }
    if (!installGate) return;
    if (installWindow.current?.userId !== freshInstallFor) {
      installWindow.current = { userId: freshInstallFor, until: Date.now() + 60_000 };
    }
    // Once open, it remains available until a decision, even after this deadline.
    if (installCardOpenFor === freshInstallFor) return;
    const remaining = installWindow.current.until - Date.now();
    if (remaining <= 0) { setFreshInstallFor(null); return; }
    if (!kqrPage && !tabletSheet && installEnv && installCardPath(installEnv)) {
      setInstallCardOpenFor(freshInstallFor);
      return;
    }
    const timeout = setTimeout(() => setFreshInstallFor(null), remaining);
    return () => clearTimeout(timeout);
  }, [freshInstallFor, currentUser?.id, isKiosk, installGate, installCardOpenFor, installEnv, kqrPage, tabletSheet]);
  const [canTabletSignIn, setCanTabletSignIn] = useState(false);
  /** The tablet's sign-in screen: the QR code (default) or today's PIN screen. */
  const [kioskSignIn, setKioskSignIn] = useState<'qr' | 'code'>('qr');
  /** false once this server answered that it has no QR sign-in (an older server): the PIN screen as before. */
  const [kqrOnServer, setKqrOnServer] = useState(true);
  const [isKioskDevicesOpen, setIsKioskDevicesOpen] = useState(false);
  // D1: the menu row shows only when the server says this signed-in phone may open a tablet here
  // (GET /api/auth/me canUseTabletSignIn, read on the sign-in cookie; never on a kiosk).
  useEffect(() => {
    setCanTabletSignIn(false);
    if (isKiosk || !currentUser?.id) { setTabletSheet(null); return; }
    let live = true;
    (async () => {
      // The server answers on the sign-in cookie only: after a new sign-in, wait for the move to it.
      for (let i = 0; i < 15 && live; i++) {
        await syncCookieSession();
        if (!live) return;
        if (isCookieSession() && !getSessionToken()) break;
        await new Promise((r) => setTimeout(r, 2000));
      }
      if (!live || !isCookieSession() || getSessionToken()) return;
      const ok = await readCanUseTabletSignIn();
      if (live) setCanTabletSignIn(ok);
    })();
    return () => { live = false; };
  }, [isKiosk, currentUser?.id, currentUser?.agencyId]);
  // The tablet's PIN screen goes back to the QR screen after 90 s with no touch.
  useEffect(() => {
    if (!isKiosk || currentUser || kioskSignIn !== 'code' || !kqrOnServer) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => setKioskSignIn('qr'), 90 * 1000); };
    arm();
    const evs = ['pointerdown', 'keydown', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => { clearTimeout(timer); evs.forEach((e) => window.removeEventListener(e, arm)); };
  }, [isKiosk, !!currentUser, kioskSignIn, kqrOnServer]);
  const [isEventsModalOpen, setIsEventsModalOpen] = useState(restoredScreen.sheet === 'events');
  const [isCreateEventModalOpen, setIsCreateEventModalOpen] = useState(false);
  // Item 7: the event being copied (dialog open while set) and the new copy to select.
  const [copySourceEvent, setCopySourceEvent] = useState<KosherEvent | null>(null);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<KosherEvent[]>([]);
  const [isFactoryAuditOpen, setIsFactoryAuditOpen] = useState(false);
  // Don 2026-10-22: the admin's agency-wide Events screen (from the dashboard).
  const [isFoodServiceOpen, setIsFoodServiceOpen] = useState(false);
  const [isFoodVisitOpen, setIsFoodVisitOpen] = useState(false);
  const [isFactoryVisitOpen, setIsFactoryVisitOpen] = useState(false);
  const [isFactoriesOpen, setIsFactoriesOpen] = useState(false);
  const [isAgencyEventsOpen, setIsAgencyEventsOpen] = useState(false);

  // Remember the main screen for a refresh (lib/screenMemory.ts): base view + main sheet only.
  const screenView = currentUser?.role === 'admin' && adminHome ? 'home' : 'board';
  const screenSheet = isVenuesDirectoryOpen ? 'venues' : isTeamModalOpen ? 'team' : isAgencyEventsOpen ? 'agency-events'
    : isHistoryModalOpen ? 'history' : isEventsModalOpen ? 'events' : null;
  // Team, Venues and agency Events reopen only once the server confirms who is
  // signed in and their role (the cached role may be stale); never on a kiosk.
  // While that waits the stored target is kept; navigation or another
  // person/agency/sign-out drops it (lib/screenMemory.ts PendingRestore).
  const pendingRestore = useRef<PendingRestore | null>(startPendingRestore(currentUser, restoredScreen, isKiosk));
  const screenNow = useRef<{ user: User | null; screen: SavedScreen }>({ user: null, screen: restoredScreen });
  screenNow.current = { user: isKiosk ? null : currentUser, screen: { view: screenView, sheet: screenSheet } };
  // Any tap or key press while the restore waits: the person's own navigation wins.
  useEffect(() => {
    if (!pendingRestore.current) return;
    const drop = () => {
      const next = pendingOnInteraction(pendingRestore.current);
      pendingRestore.current = next.pending;
      const { user, screen } = screenNow.current;
      if (next.save && user) saveScreen(user, screen);
      off();
    };
    const off = () => { window.removeEventListener('pointerdown', drop, true); window.removeEventListener('keydown', drop, true); };
    window.addEventListener('pointerdown', drop, true);
    window.addEventListener('keydown', drop, true);
    return off;
  }, []);
  useEffect(() => {
    const screen = { view: screenView, sheet: screenSheet } as SavedScreen;
    const next = pendingOnScreen(pendingRestore.current, isKiosk ? null : currentUser, screen);
    pendingRestore.current = next.pending;
    if (isKiosk || !currentUser || !next.save) return;
    saveScreen(currentUser, screen);
  }, [isKiosk, currentUser, screenView, screenSheet]);
  useEffect(() => {
    const sheet = restoredScreen.sheet;
    const cached = currentUser;
    if (isKiosk || !cached || !isRestrictedSheet(sheet)) return;
    let live = true;
    apiFetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((me) => {
        if (!live) return;
        const pending = pendingRestore.current;
        const answer = pendingOnAnswer(pending, cached, me, sheet);
        pendingRestore.current = answer.pending;
        if (answer.saveDefault && pending) saveScreen(cached, { view: pending.at?.startsWith('home') ? 'home' : 'board', sheet: null });
        if (!answer.open) return;
        if (sheet === 'venues') setIsVenuesDirectoryOpen(true);
        else if (sheet === 'team') setIsTeamModalOpen(true);
        else setIsAgencyEventsOpen(true);
      });
    return () => { live = false; };
    // Once, for the screen this page loaded with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Fail closed: a sheet the (refreshed) role cannot see never stays open.
  useEffect(() => {
    if (isKiosk || !screenSheet || sheetAllowed(currentUser, screenSheet)) return;
    if (screenSheet === 'venues') setIsVenuesDirectoryOpen(false);
    else if (screenSheet === 'team') setIsTeamModalOpen(false);
    else if (screenSheet === 'agency-events') setIsAgencyEventsOpen(false);
    else if (screenSheet === 'history') setIsHistoryModalOpen(false);
    else setIsEventsModalOpen(false);
  }, [isKiosk, currentUser, screenSheet]);
  const [agencyEventsReload, setAgencyEventsReload] = useState(0);
  const [createEventVenueId, setCreateEventVenueId] = useState<string | null>(null);

  // In-App Confirm Dialog State (replaces window.confirm)
  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string | React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    variant?: 'danger' | 'warning' | 'primary';
    icon?: 'trash' | 'alert' | 'rotate' | 'shield';
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // The server list is authoritative; grants in the login payload narrow it.
  const eligibleVenues = useMemo(() => eligibleVenuesFor(currentUser, venues), [venues, currentUser]);

  // Compute active venue
  const currentVenue = useMemo<Venue | null>(() => {
    if (venues.length === 0) return null;
    if (currentUser?.role !== 'admin') {
      if (!currentUser) return null;
      const saved = typeof window !== 'undefined'
        ? localStorage.getItem(venueStorageKey(currentUser)) : currentVenueId;
      return resolveVenue(currentUser, eligibleVenues, saved);
    }
    if (currentVenueId) {
      const match = venues.find((v) => v.id === currentVenueId);
      if (match) return match;
    }
    return venues[0] || null;
  }, [venues, currentVenueId, currentUser, eligibleVenues]);

  // 12a-c: on a server that sends the person's own scope (myVenueRev), a
  // non-admin whose scope holds none of the loaded venues (last tick ended,
  // or their own end date just passed) sees the no-venue screen, not an empty board.
  const noVenueInScope = !!currentUser && currentUser.role !== 'admin' && !isKiosk
    && typeof currentUser.myVenueRev === 'number' && Array.isArray(currentUser.myVenueIds)
    && venues.length > 0 && eligibleVenues.length === 0;

  // Venue discovery survives switches; only an authentication change invalidates it.
  const userRequestContext = useRef({ userId: currentUser?.id, generation: 0 });
  if (userRequestContext.current.userId !== currentUser?.id) {
    userRequestContext.current = { userId: currentUser?.id, generation: userRequestContext.current.generation + 1 };
  }
  // 12a-c: set once handleLogout exists (below); the socket handler calls it.
  const kioskSessionEndedRef = useRef<() => void>(() => {});
  const socketContext = useRef({ currentUser, venues, eligibleVenues, currentVenueId, currentVenue, isKiosk, onKioskSessionEnded: () => kioskSessionEndedRef.current() });
  socketContext.current = { currentUser, venues, eligibleVenues, currentVenueId, currentVenue, isKiosk, onKioskSessionEnded: () => kioskSessionEndedRef.current() };

  // Invalidate synchronously so a response cannot land between selection and effects.
  const requestContext = useRef({ key: '', generation: 0 });
  const requestKey = JSON.stringify([currentUser?.id || null, currentVenue?.id || null]);
  if (requestContext.current.key !== requestKey) {
    requestContext.current = { key: requestKey, generation: requestContext.current.generation + 1 };
    setTasks([]);
    setShiftsByVenue({});
    setHistoryLogs([]);
    setEvents([]);
    setKnownUsers([]);
  }

  // Item 6: the active venue's IANA zone (venue -> agency -> America/New_York).
  // "Today" in the app is the venue's local day, never the device zone or UTC.
  const currentVenueTimeZone = venueTimeZone(currentVenue, currentUser);
  const venueShifts = clientVenueShifts(shiftsByVenue[currentVenue?.id || ''] || [], currentVenue?.id || '', currentUser?.agencyId);
  const shiftFilterKey = `task_shift_filter:${JSON.stringify([currentUser?.agencyId || 'agency-hkc', currentVenue?.id || ''])}`;
  const readShiftPick = () => {
    try { return localStorage.getItem(shiftFilterKey) || ''; } catch { return ''; }
  };
  const [shiftPick, setShiftPick] = useState(() => ({ key: shiftFilterKey, id: readShiftPick() }));
  if (shiftPick.key !== shiftFilterKey) setShiftPick({ key: shiftFilterKey, id: readShiftPick() });
  const shiftFilterOptions = sortShiftsByStart(venueShifts.filter((s) => !('deleted' in s && s.deleted)));
  const hasNoShift = tasks.some((task) => task.venueId === currentVenue?.id && matchesShiftFilter(task, NO_SHIFT_FILTER, shiftsByVenue[currentVenue?.id || ''] || []));
  const selectedShift = !isKiosk && canUserAssignTasks(currentUser) && shiftPick.key === shiftFilterKey
    ? validShiftFilter(shiftPick.id, shiftFilterOptions, hasNoShift) : '';
  const changeShift = (id: string) => {
    setShiftPick({ key: shiftFilterKey, id });
    try { localStorage.setItem(shiftFilterKey, id); } catch { /* Device storage can be unavailable. */ }
  };
  const shiftsLoaded = Object.prototype.hasOwnProperty.call(shiftsByVenue, currentVenue?.id || '');
  const tasksLoaded = tasksLoadedGeneration === requestContext.current.generation;
  const rememberedShift = rememberedShiftFilter(shiftPick.id, shiftFilterOptions, hasNoShift, shiftsLoaded, tasksLoaded);
  useEffect(() => {
    if (shiftPick.key === shiftFilterKey && shiftPick.id !== rememberedShift) changeShift(rememberedShift);
  }, [shiftFilterKey, shiftPick, rememberedShift]);

  const [shiftRow, setShiftRow] = useState<HTMLDivElement | null>(null);
  const [moreShiftsRight, setMoreShiftsRight] = useState(false);
  const shiftOptionIds = shiftFilterOptions.map((shift) => shift.id).join('|');
  useEffect(() => {
    if (!shiftRow) return;
    const revealPick = () => {
      const picked = shiftRow.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (picked) {
        const rowBounds = shiftRow.getBoundingClientRect();
        const bounds = picked.getBoundingClientRect();
        if (bounds.left < rowBounds.left) shiftRow.scrollLeft -= rowBounds.left - bounds.left;
        else if (bounds.right > rowBounds.right) shiftRow.scrollLeft += bounds.right - rowBounds.right;
      }
    };
    const updateFade = () => setMoreShiftsRight(shiftRow.scrollWidth - shiftRow.clientWidth - shiftRow.scrollLeft > 1);
    const resized = () => { revealPick(); updateFade(); };
    resized();
    const observer = new ResizeObserver(resized);
    observer.observe(shiftRow);
    shiftRow.addEventListener('scroll', updateFade, { passive: true });
    return () => { observer.disconnect(); shiftRow.removeEventListener('scroll', updateFade); };
  }, [shiftRow, selectedShift, shiftOptionIds, hasNoShift]);
  const shiftsById = useMemo(() => {
    const records = Object.values<Shift[]>(shiftsByVenue).flat();
    const all = venues.flatMap((v) => clientVenueShifts(records, v.id, v.agencyId || currentUser?.agencyId));
    const map = new Map<string, Shift>(all.map((s) => [s.id, s]));
    tasks.forEach((task) => { const shift = resolveTaskShift(task, records); if (shift && task.shiftId) map.set(task.shiftId, shift); });
    return map;
  }, [shiftsByVenue, venues, tasks, currentUser?.agencyId]);
  const [dayKey, setDayKey] = useState(() => Date.now());
  useEffect(() => {
    // Tick even within the same day: shift continuations and overdue badges
    // change at minute boundaries, without a task or websocket update.
    const updateDay = () => setDayKey(Date.now());
    updateDay();
    const timer = window.setInterval(updateDay, 60_000);
    return () => window.clearInterval(timer);
  }, [currentVenueTimeZone]);
  const venueNow = new Date(dayKey);
  const todayYmd = workDateIn(currentVenueTimeZone, venueNow);
  const todayWeekday = weekdayIn(currentVenueTimeZone, venueNow);
  const nowMinutes = minutesIn(currentVenueTimeZone, venueNow);
  const effectiveDayView = canUserAssignTasks(currentUser) && !isKiosk ? dayView : 'today';
  // Don (Nov 1): a mashgiach sees only the tasks assigned to them or to everyone.
  // People who can create/edit tasks, and the venue kiosk, still see the whole venue.
  const onlyOwnTasks = !isKiosk && seesOnlyOwnTasks(currentUser, canUserAssignTasks(currentUser));
  const visibilityContext = useRef({ shiftsByVenue, venues, currentVenue, currentUser });
  visibilityContext.current = { shiftsByVenue, venues, currentVenue, currentUser };
  const taskVenueZone = (task: Task) => {
    const ctx = visibilityContext.current;
    return venueTimeZone(ctx.venues.find((v) => v.id === task.venueId) || ctx.currentVenue, ctx.currentUser);
  };
  const taskVenueToday = (task: Task) => workDateIn(taskVenueZone(task));
  // A private replacement must survive midnight while its Night occurrence continues.
  const visibilityOccurrence = (task: Task, records?: Shift[]) => {
    const zone = taskVenueZone(task);
    const now = new Date(), today = workDateIn(zone, now);
    const shift = resolveTaskShift(task, records || Object.values<Shift[]>(visibilityContext.current.shiftsByVenue).flat());
    return shift ? shiftPeopleOccurrenceDay(shift, today, weekdayIn(zone, now), minutesIn(zone, now)) : today;
  };
  const taskWeekday = useCallback((task: Task) => {
    const shift = task.shiftId ? shiftsById.get(task.shiftId) : undefined;
    return shift ? shiftDisplayWeekday(shift, todayYmd, todayWeekday, nowMinutes) : todayWeekday;
  }, [shiftsById, todayYmd, todayWeekday, nowMinutes]);
  const taskOccurrenceDate = useCallback((task: Task) => {
    const shift = task.shiftId ? shiftsById.get(task.shiftId) : undefined;
    return shift ? shiftPeopleOccurrenceDay(shift, todayYmd, todayWeekday, nowMinutes) : todayYmd;
  }, [shiftsById, todayYmd, todayWeekday, nowMinutes]);
  // Today's list (the venue's day; for a mashgiach only their own + everyone's tasks).
  const todayTasks = useMemo(() => {
    const applicable = tasks.map((task) => taskWithShiftTimes(task, shiftsById, taskWeekday(task))).filter((task) => {
      const shift = task.shiftId ? shiftsById.get(task.shiftId) : undefined;
      if (shift) return taskOccursToday(task, shiftsById, todayYmd, todayWeekday, nowMinutes) &&
        (!onlyOwnTasks || taskIsForViewer(task, currentUser?.email, taskOccurrenceDate(task)));
      return taskAppliesOn(task, todayYmd, todayWeekday) &&
        (!onlyOwnTasks || taskIsForViewer(task, currentUser?.email, taskOccurrenceDate(task)));
    });
    return onlyOwnTasks && currentUser
      ? tasksVisibleOnShift(applicable, venueShifts, currentUser, todayYmd, todayWeekday, nowMinutes)
      : applicable;
  }, [tasks, shiftsById, venueShifts, todayYmd, todayWeekday, nowMinutes, dayKey, currentVenueTimeZone, onlyOwnTasks, currentUser, taskWeekday, taskOccurrenceDate]);
  // The list on screen: today's, or every task when an editor picks "All days".
  const dayTasks = effectiveDayView === 'all' ? tasks : todayTasks;
  const filterDefaults: FilterDefaults = {
    dayView: 'today',
    quickFilter: !isKiosk && (currentUser?.role === 'mashgiach' || currentUser?.role === 'worker') ? 'mine' : 'all',
  };
  const filterState: FilterState = { dayView: effectiveDayView, quickFilter: activeTabFilter, categories: selectedCategories, search: searchQuery,
    shift: selectedShift ? { id: selectedShift, label: selectedShift === NO_SHIFT_FILTER ? 'No shift' : shiftFilterOptions.find((shift) => shift.id === selectedShift)!.name } : undefined,
  };
  const hasActiveFilters = activeFilterChips(filterState, filterDefaults).length > 0;
  const changeFilters = (next: FilterState) => {
    setDayView(next.dayView);
    setActiveTabFilter(next.quickFilter);
    setSelectedCategories(next.categories);
    setSearchQuery(next.search);
    changeShift(next.shift?.id || '');
  };
  const clearAllFilters = () => changeFilters(clearActiveFilter(filterState, filterDefaults, 'all'));
  const showingFilters = <ActiveFilters state={filterState} defaults={filterDefaults} onChange={changeFilters} onClearAll={clearAllFilters} kiosk={isKiosk} />;

  // 5a — Updates panel context. The generation bumps whenever the signed-in
  // context changes (user, agency, venue, kiosk session): the Updates center
  // then drops everything from the old context — lists, counts, banner,
  // drafts, recordings (plan C5). The kiosk idle sign-out reaches here as a
  // logout, so its sheet and state clear the same way (plan C4).
  const updatesCtxKey = currentUser
    ? `${currentUser.id}|${currentUser.agencyId || 'agency-hkc'}|${currentVenue?.id || ''}|${isKiosk ? 'kiosk' : 'app'}`
    : '';
  // The generation is derived synchronously during render (React's
  // adjust-state-during-render pattern): the context object below is never
  // observed with a new venue and a stale generation, not even for one frame.
  const [updatesGenState, setUpdatesGenState] = useState({ key: '', gen: 0 });
  if (updatesGenState.key !== updatesCtxKey) {
    setUpdatesGenState({ key: updatesCtxKey, gen: updatesGenState.gen + 1 });
  }
  const updatesGen = updatesGenState.gen;
  const updatesCtx: UpdatesContext | null = useMemo(
    () =>
      currentUser && currentVenue
        ? {
            userId: currentUser.id,
            email: currentUser.email,
            name: currentUser.name,
            role: currentUser.role,
            agencyId: currentUser.agencyId || 'agency-hkc',
            venueId: currentVenue.id,
            kiosk: isKiosk,
            gen: updatesGen,
          }
        : null,
    [currentUser, currentVenue, isKiosk, updatesGen],
  );
  const updates = useUpdatesCenter(updatesCtx);

  // 5b: the ✓✓ reader list opens over the sheet's body (admin/coordinator
  // only — the server refuses anyone else).
  const [readersFor, setReadersFor] = useState<{ kind: 'announcement' | 'alert'; id: string; title: string } | null>(null);
  useEffect(() => { if (!updates.sheetOpen) setReadersFor(null); }, [updates.sheetOpen]);

  // 5b: a tapped alert notification opens the Alerts tab on that alert —
  // from a cold start (?updates=alerts&alert=<id>) or, with the app already
  // open, from the service worker's OPEN_URL message (A5/A10: only the two
  // params are read, from a same-origin URL; nothing navigates or reloads,
  // and an unsent draft is never cleared by it). Never on the kiosk.
  // TEAMNOTES: a tapped @mention push opens the Shift notes tab the same way
  // (?updates=notes&note=<id>).
  // (RV2: the note's venue rides along, &venue=<id>; the app switches to it
  // first when the person may select it, then opens the tab.)
  type UpdatesLink = { tab: 'alerts' | 'notes'; id: string; venue?: string };
  const linkFrom = (q: URLSearchParams): UpdatesLink | null =>
    q.get('updates') === 'alerts' ? { tab: 'alerts', id: q.get('alert') || '' }
      : q.get('updates') === 'notes' ? { tab: 'notes', id: q.get('note') || '', venue: q.get('venue') || undefined }
        : null;
  const linkSwitchRef = useRef<string | null>(null);
  const [pendingAlertLink, setPendingAlertLink] = useState<UpdatesLink | null>(() => {
    try {
      return linkFrom(new URLSearchParams(window.location.search));
    } catch { return null; }
  });
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | undefined;
      if (d?.type !== 'OPEN_URL' || typeof d.url !== 'string') return;
      try {
        const u = new URL(d.url, window.location.origin);
        if (u.origin !== window.location.origin) return;
        const link = linkFrom(u.searchParams);
        if (link) setPendingAlertLink(link);
      } catch { /* ignore */ }
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, []);
  useEffect(() => {
    if (pendingAlertLink === null || !updatesCtx) return;
    const linkVenue = pendingAlertLink.venue;
    if (!isKiosk && linkVenue && linkVenue !== currentVenue?.id && currentUser &&
        venues.some((v) => v.id === linkVenue) &&
        (currentUser.role === 'admin' || eligibleVenues.some((v) => v.id === linkVenue))) {
      // Switch once; this effect runs again when the new venue's context lands.
      if (linkSwitchRef.current !== linkVenue) { linkSwitchRef.current = linkVenue; handleSelectVenue(linkVenue); }
      return;
    }
    linkSwitchRef.current = null;
    if (!isKiosk) updates.setSheetOpen(true, pendingAlertLink.tab, pendingAlertLink.id || null);
    setPendingAlertLink(null);
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('updates');
      u.searchParams.delete('alert');
      u.searchParams.delete('note');
      u.searchParams.delete('venue');
      window.history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAlertLink, updatesCtx]);

  // Reconcile after login, a fresh venue list, and INITIAL_STATE.
  useEffect(() => {
    if (!currentUser) {
      setCurrentVenueId(null);
      setIsVenueSwitcherOpen(false);
    } else if (currentUser.role !== 'admin') {
      setCurrentVenueId(currentVenue?.id || null);
      if (currentVenue && typeof window !== 'undefined') {
        localStorage.setItem(venueStorageKey(currentUser), currentVenue.id);
      }
      if (eligibleVenues.length < 2) setIsVenueSwitcherOpen(false);
    }
  }, [currentUser, venues, currentVenue?.id, eligibleVenues]);

  // Show temporary toast notification
  // 12a-c: the one line the kiosk name list shows after a person's time ended.
  const [kioskNotice, setKioskNotice] = useState<string | null>(null);
  // 12a-c: bumps when the server's clock (serverNow) moved, so end timers re-arm.
  const [serverClockRev, setServerClockRev] = useState(0);

  // 12a-c (5.8): when one of the person's own end dates passes (server clock),
  // drop that venue now; the server's own update follows. One timer, re-armed
  // on every change, and re-checked when the tab comes back.
  useEffect(() => {
    if (isKiosk || !currentUser || currentUser.role === 'admin' || !currentUser.myVenueUntil) return;
    const until = currentUser.myVenueUntil;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => setCurrentUser((prev) => withoutEndedVenues(prev, serverNowMs()));
    const arm = () => {
      if (timer) clearTimeout(timer);
      const next = nextEndMs(until, serverNowMs());
      if (next === null) return;
      // Long waits are re-armed (browser timers cap near 24.8 days).
      timer = setTimeout(() => { check(); arm(); }, Math.min(Math.max(0, next - serverNowMs()) + 250, 6 * 3600000));
    };
    check();
    arm();
    const onVisible = () => { if (document.visibilityState === 'visible') { check(); arm(); } };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [isKiosk, currentUser?.id, currentUser?.role, JSON.stringify(currentUser?.myVenueUntil || null), serverClockRev]);

  // 12a-c (RV2): when the editor's venue leaves the person's own scope (their
  // end date passed, or a pushed SCOPE_CHANGED removed it), close the editor
  // and drop the task it held, so the lost venue's data is not left on screen.
  // Only with the server's own scope (myVenueIds); admins and old servers keep today's behavior.
  useEffect(() => {
    if (!isTaskModalOpen || isKiosk) return;
    if (!venueLeftOwnScope(currentUser, taskEditorVenueId)) return;
    setIsTaskModalOpen(false);
    setTaskToEdit(null);
    setTaskEditorVenueId(null);
    showToast(END_DATE_TEXT.editorClosed);
  }, [isTaskModalOpen, isKiosk, taskEditorVenueId, currentUser?.role, JSON.stringify(currentUser?.myVenueIds ?? null)]);

  const showToast = (msg: string, ms = 3500) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), ms);
  };

  // 1. Fetch Venues whenever user changes, and (NOVENUE) whenever the
  // person's own scope changes, so a new venue is never missing from the list.
  // A failed load is tried again (2 s, 4 s, ... up to 30 s, and when back online).
  const ownVenueListKey = venueListKey(currentUser);
  useEffect(() => {
    if (!currentUser) return;
    const generation = userRequestContext.current.generation;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const isCurrent = () => !cancelled && userRequestContext.current.generation === generation;
    const key = ownVenueListKey;
    const failed = () => {
      if (!isCurrent()) return;
      venuesFailures.current += 1;
      setVenuesLoadFailed(true);
      retryTimer = setTimeout(() => { if (isCurrent()) setVenuesRetry((n) => n + 1); }, venueRetryDelayMs(venuesFailures.current));
    };
    const url = `/api/venues?userEmail=${encodeURIComponent(currentUser.email)}`;
    // A request that never answers counts as a failed one (and is retried).
    const abort = new AbortController();
    const deadline = setTimeout(() => abort.abort(), VENUE_LOAD_TIMEOUT_MS);
    apiFetch(url, { signal: abort.signal })
      .then((res) => res.json())
      .then((data) => {
        if (!isCurrent()) return;
        if (data.isDemoCleared !== undefined) {
          setIsDemoCleared(Boolean(data.isDemoCleared));
        }
        if (Array.isArray(data.venues)) {
          setVenues(data.venues);
          venuesFailures.current = 0;
          setVenuesLoadFailed(false);
          setVenuesLoadedKey(key);
          if (currentUser.role !== 'admin') {
            // currentVenue and the reconcile effect resolve this fresh list.
          } else if (!currentVenueId && data.venues.length > 0) {
            setCurrentVenueId(data.venues[0].id);
          } else if (data.venues.length === 0) {
            setCurrentVenueId(null);
          }
        } else {
          failed();
        }
      })
      .catch((err) => { console.warn('Could not fetch /api/venues:', err); failed(); })
      .finally(() => clearTimeout(deadline));
    return () => { cancelled = true; clearTimeout(deadline); abort.abort(); if (retryTimer) clearTimeout(retryTimer); };
  }, [currentUser?.id, currentUser?.email, currentUser?.role, ownVenueListKey, venuesRetry]);
  useEffect(() => {
    if (!venuesLoadFailed || typeof window === 'undefined') return;
    const online = () => setVenuesRetry((n) => n + 1);
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [venuesLoadFailed]);
  const venueListLoading = venueListPending(currentUser, isKiosk, venuesLoadedKey);

  // 2. Fetch Tasks, History, and Users scoped to the active venue
  useEffect(() => {
    if (!currentUser) return;
    const generation = requestContext.current.generation;
    let cancelled = false;
    const isCurrent = () => !cancelled && requestContext.current.generation === generation;
    const activeVenueId = currentVenue?.id || (currentUser.role === 'admin' ? currentVenueId : null);
    if (currentUser.role !== 'admin' && !activeVenueId) return;
    const qs = activeVenueId
      ? `?venueId=${encodeURIComponent(activeVenueId)}&userEmail=${encodeURIComponent(currentUser.email)}`
      : `?userEmail=${encodeURIComponent(currentUser.email)}`;

    apiFetch(`/api/tasks${qs}`)
      .then(async (res) => ({ data: await res.json(), version: versionFromResponse(res) }))
      .then(({ data, version }) => {
        if (!isCurrent()) return;
        if (activeVenueId && Array.isArray(data.shifts)) setShiftsByVenue((prev) => ({ ...prev, [activeVenueId]: Array.isArray(data.shifts) ? data.shifts.filter((s: Shift) => s.venueId === activeVenueId) : [] }));
        if (Array.isArray(data.tasks)) {
          setTasksLoadedGeneration(generation);
          setTasks(data.tasks.filter((t: Task) => canSeeTask(t, currentUser, taskVenueToday(t), visibilityOccurrence(t, Array.isArray(data.shifts) ? data.shifts : []))), version);
        }
      })
      .catch((err) => console.warn('Could not fetch /api/tasks:', err));

    apiFetch(`/api/history${qs}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isCurrent()) return;
        if (Array.isArray(data.historyLogs)) {
          setHistoryLogs(data.historyLogs);
        }
      })
      .catch((err) => console.warn('Could not fetch /api/history:', err));

    apiFetch(`/api/users${qs}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isCurrent()) return;
        if (Array.isArray(data.users)) {
          setKnownUsers(data.users);
        }
      })
      .catch(() => {});

    apiFetch(`/api/events${qs}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isCurrent()) return;
        if (Array.isArray(data.events)) {
          setEvents(data.events);
        }
      })
      .catch((err) => console.warn('Could not fetch /api/events:', err));
    return () => { cancelled = true; };
  }, [currentVenue?.id, currentUser?.id, currentUser?.email, currentUser?.role]);

  // 3. Connect Real-time WebSocket with venue filtering
  useEffect(() => {
    realtimeSocket.connect(currentUser?.email, currentUser?.name);

    const unsubStatus = realtimeSocket.onStatusChange((status) => {
      setIsRealtimeConnected(status);
    });

    const generation = requestContext.current.generation;
    const unsubMsg = realtimeSocket.onMessage((msg: Omit<ServerBroadcastMessage, 'type'> & { type: ServerBroadcastMessage['type'] | 'SHIFTS_UPDATED' }) => {
      const { currentUser, venues, eligibleVenues, currentVenueId, currentVenue } = socketContext.current;
      if (requestContext.current.generation !== generation || !currentUser) return;
      // 12a-c (5.8): a person's scope changed (a tick, an end date, an untick).
      // Take the new scope quietly (no toast); the INITIAL_STATE that follows
      // replaces the data. Kiosk sockets never get this.
      if (msg.type === 'SCOPE_CHANGED') {
        if (!socketContext.current.isKiosk && currentUser.role !== 'admin' && msg.payload) {
          if (noteServerNow(msg.payload.serverNow)) setServerClockRev((n) => n + 1);
          setCurrentUser((prev) => withOwnScope(prev, currentUser.id, msg.payload));
        }
        return;
      }
      // 12a-c: this person's time at the tablet's venue ended. The tablet stays
      // paired; it returns to the name list with one plain line.
      if (msg.type === 'KIOSK_SESSION_ENDED') {
        if (socketContext.current.isKiosk) socketContext.current.onKioskSessionEnded();
        return;
      }
      // 12a-c: a server that sends myVenueRev scopes the venue list itself
      // (the person's own scope at this moment), so the list is the scope.
      const scopeFromServer = msg.type === 'INITIAL_STATE' && !socketContext.current.isKiosk
        && currentUser.role !== 'admin' && typeof msg.payload?.myVenueRev === 'number' && Array.isArray(msg.payload?.venues);
      const snapshotVenues: Venue[] = msg.type === 'INITIAL_STATE' && Array.isArray(msg.payload?.venues)
        ? (scopeFromServer ? msg.payload.venues : eligibleVenuesFor(currentUser, msg.payload.venues)) : eligibleVenues;
      const filterStaffVenue = currentUser.role !== 'admin' && snapshotVenues.length >= 2;
      // ADMINVENUE: an admin's socket carries the whole agency; narrow every
      // task/history/event payload to the venue on screen (as REST does).
      const venueScope = socketVenueScope(currentUser, currentVenue?.id || (currentUser.role === 'admin' ? currentVenueId : null), filterStaffVenue);
      const eventScope = currentUser.role === 'admin' ? venueScope : (filterStaffVenue ? currentVenue?.id || null : null);
      if (currentUser.role !== 'admin' && !currentVenue && msg.type !== 'INITIAL_STATE') return;
      // Stage 2 version contract: every broadcast carries the document
      // version that produced it — keep the client's last-known version fresh
      // so the next update sends a current expectedVersion.
      if (msg.version !== undefined) observeVersion(msg.version);
      // Filter out messages for other venues if venueId is present
      const msgVenueId = (msg.payload as any)?.venueId;
      // (TASK_UPDATED goes on: a task moved to another venue is removed below.)
      if (msgVenueId && currentVenue?.id && msgVenueId !== currentVenue.id && msg.type !== 'TASK_UPDATED') {
        return;
      }

      if (msg.type === 'SHIFTS_UPDATED' && msg.payload?.venueId && Array.isArray(msg.payload.shifts)) {
        const venueId = msg.payload.venueId;
        if (inVenueScope({ venueId }, venueScope)) {
          setShiftsByVenue((prev) => ({ ...prev, [venueId]: msg.payload.shifts.filter((s: Shift) => s.venueId === venueId) }));
        }
      }
      if (msg.type === 'INITIAL_STATE' && msg.payload) {
        // A session restored from before #97 has no agencyLogoRev: take the fresh
        // agency fields from the user's own roster row (runs before any early return).
        if (Array.isArray(msg.payload.users)) setCurrentUser((prev) => withFreshAgencyFields(prev, msg.payload.users));
        if (scopeFromServer) {
          if (noteServerNow(msg.payload.serverNow)) setServerClockRev((n) => n + 1);
          setCurrentUser((prev) => withOwnScope(prev, currentUser.id, {
            venueIds: (msg.payload.venues as Venue[]).map((v) => v.id),
            myVenueUntil: msg.payload.myVenueUntil,
            myVenueRev: msg.payload.myVenueRev,
          }));
          // NOVENUE: this list IS the delivered scope.
          setVenuesLoadedKey(deliveredVenueListKey(currentUser, msg.payload.myVenueRev, (msg.payload.venues as Venue[]).map((v) => v.id)));
        }
        if (currentUser.role !== 'admin') {
          if (Array.isArray(msg.payload.venues)) setVenues(msg.payload.venues);
          const saved = typeof window !== 'undefined'
            ? localStorage.getItem(venueStorageKey(currentUser)) : currentVenueId;
          const nextVenue = resolveVenue(currentUser, snapshotVenues, saved);
          if (!nextVenue || nextVenue.id !== currentVenue?.id) {
            setTasks([]);
            setShiftsByVenue({});
            setHistoryLogs([]);
            setEvents([]);
            setKnownUsers([]);
            return;
          }
        }
        if (Array.isArray(msg.payload.tasks)) {
          setTasksLoadedGeneration(generation);
          setTasks(scopeListToVenue<Task>(msg.payload.tasks, venueScope)
            .filter((t: Task) => canSeeTask(t, currentUser, taskVenueToday(t), visibilityOccurrence(t))), msg.version);
        }
        if (Array.isArray(msg.payload.historyLogs)) setHistoryLogs(scopeListToVenue(msg.payload.historyLogs, venueScope));
        if (Array.isArray(msg.payload.events)) setEvents(scopeListToVenue(msg.payload.events, eventScope));
        if (Array.isArray(msg.payload.users)) setKnownUsers(msg.payload.users);
        if (msg.payload.activeWorkersCount !== undefined) {
          setActiveWorkersCount(msg.payload.activeWorkersCount);
        }
      } else if (msg.type === 'TASK_UPDATED' && msg.payload) {
        const updated = msg.payload as Task;
        // Shown here only if this person may see it AND it belongs to the venue
        // on screen; otherwise it leaves the list (e.g. moved to another venue)
        // and no toast names it.
        const shownHere = canSeeTask(updated, currentUser, taskVenueToday(updated), visibilityOccurrence(updated)) && inVenueScope(updated, venueScope)
          && !(updated.venueId && currentVenue?.id && updated.venueId !== currentVenue.id);
        setTasks((prev) =>
          shownHere
            ? prev.map((t) => (t.id === updated.id ? updated : t))
            : prev.filter((t) => t.id !== updated.id),
          msg.version
        );
        if (shownHere && msg.senderEmail && currentUser && msg.senderEmail !== currentUser.email) {
          showToast(`${updated.updatedByName || msg.senderEmail} updated "${updated.title}"`);
        }
      } else if (msg.type === 'TASK_CREATED' && msg.payload) {
        const created = msg.payload as Task;
        if (!canSeeTask(created, currentUser, taskVenueToday(created), visibilityOccurrence(created)) || !inVenueScope(created, venueScope)) return;
        setTasks((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]), msg.version);
        if (msg.senderEmail && currentUser && msg.senderEmail !== currentUser.email) {
          showToast(`New assignment added: "${created.title}"`);
        }
      } else if (msg.type === 'TASK_DELETED' && msg.payload) {
        setTasks((prev) => prev.filter((t) => t.id !== msg.payload.id));
      } else if (msg.type === 'DAILY_RESET' && msg.payload) {
        if (Array.isArray(msg.payload.tasks))
          setTasks(scopeListToVenue<Task>(msg.payload.tasks, venueScope)
            .filter((t: Task) => canSeeTask(t, currentUser, taskVenueToday(t), visibilityOccurrence(t))), msg.version);
        if (Array.isArray(msg.payload.historyLogs)) setHistoryLogs(scopeListToVenue(msg.payload.historyLogs, venueScope));
        showToast('Daily board has refreshed for the day! Previous records archived.');
      } else if (msg.type === 'HISTORY_PRUNED' && msg.payload) {
        // 8r: history older than 7 days was removed on the server; replace
        // the list with the server's committed, per-recipient copy.
        if (Array.isArray(msg.payload.historyLogs)) {
          if (!venueScope) setHistoryLogs(msg.payload.historyLogs);
          else setHistoryLogs(scopeListToVenue(msg.payload.historyLogs, venueScope));
        }
      } else if (msg.type === 'AGENCY_UPDATED' && msg.payload?.agency?.id) {
        // Item 6: the agency zone decides "today" for venues without their own
        // zone — apply the confirmed change for the signed-in user's own
        // agency (no reload). Absent/invalid zone = America/New_York.
        const ag = msg.payload.agency;
        const nextTz = isValidTimeZone(ag.timeZone) ? ag.timeZone : undefined;
        setCurrentUser((prev) => {
          if (!prev || (prev.agencyId || 'agency-hkc') !== ag.id) return prev;
          const hasLogo = Object.prototype.hasOwnProperty.call(ag, 'logoRev');
          // QA2 #27: a renamed agency shows its new name without a reload.
          const nextName = typeof ag.name === 'string' && ag.name.trim() ? ag.name : prev.agencyName;
          const nextRev = validRev(ag.logoRev) ? ag.logoRev : null;
          if (prev.agencyName === nextName && prev.agencyTimeZone === nextTz && (!hasLogo || (Object.prototype.hasOwnProperty.call(prev, 'agencyLogoRev') && prev.agencyLogoRev === nextRev))) return prev;
          return { ...prev, agencyName: nextName, agencyTimeZone: nextTz, ...(hasLogo ? { agencyLogoRev: nextRev } : {}) };
        });
      } else if (msg.type === 'VENUE_UPDATED' && msg.payload?.venue?.id) {
        // Item 6: a venue edit (e.g. its time zone) — update only a venue this
        // client already holds; never add one.
        const upd = msg.payload.venue as Venue;
        setVenues((prev) => (prev.some((v) => v.id === upd.id) ? prev.map((v) => (v.id === upd.id ? { ...v, ...upd } : v)) : prev));
      } else if (msg.type === 'USER_PRESENCE' && msg.payload) {
        if (msg.payload.activeWorkersCount !== undefined) {
          setActiveWorkersCount(msg.payload.activeWorkersCount);
        }
      } else if (msg.type === 'POOL_UPDATED') {
        // 12b-c: a count only (no personal data); an open Pool reloads itself.
        try { window.dispatchEvent(new CustomEvent(POOL_UPDATED_EVENT)); } catch { /* old browsers */ }
      } else if (msg.type === 'USERS_UPDATED' && msg.payload) {
        if (Array.isArray(msg.payload.users)) {
          setKnownUsers(msg.payload.users);
          setCurrentUser((prev) => withFreshAgencyFields(prev, msg.payload.users));
        }
      } else if (msg.type === 'EVENT_CREATED' && msg.payload?.event) {
        const newEvt = msg.payload.event as KosherEvent;
        if (!inVenueScope(newEvt, eventScope)) return;
        setEvents((prev) => {
          if (prev.some((e) => e.id === newEvt.id)) return prev;
          return [...prev, newEvt];
        });
        if (msg.senderEmail && currentUser && msg.senderEmail !== currentUser.email) {
          const isAssignedToMe =
            newEvt.assignedMashgiachEmail &&
            newEvt.assignedMashgiachEmail.toLowerCase() === currentUser.email.toLowerCase();
          if (isAssignedToMe) {
            showToast(`⭐ You have been assigned as Mashgiach for: "${newEvt.title}"!`);
          } else {
            showToast(`New Kosher Event registered: "${newEvt.title}"`);
          }
        }
      } else if (msg.type === 'EVENT_UPDATED' && msg.payload?.event) {
        const updatedEvt = msg.payload.event as KosherEvent;
        setEvents((prev) => (inVenueScope(updatedEvt, eventScope)
          ? prev.map((e) => (e.id === updatedEvt.id ? updatedEvt : e))
          : prev.filter((e) => e.id !== updatedEvt.id)));
      } else if (msg.type === 'EVENT_DELETED' && msg.payload?.id) {
        setEvents((prev) => prev.filter((e) => e.id !== msg.payload.id));
      } else if (msg.type === 'DEMO_RESTORED') {
        if (Array.isArray(msg.payload?.venues)) {
          setVenues(msg.payload.venues);
          if (msg.payload.venues.length > 0) {
            setCurrentVenueId(msg.payload.venues[0].id);
          }
        }
        // The restore selects the first venue; a scoped screen shows only its records.
        const restoredScope = venueScope && msg.payload?.venues?.[0]?.id ? String(msg.payload.venues[0].id) : venueScope;
        const restoredEventScope = currentUser.role === 'admin' ? restoredScope : eventScope;
        if (Array.isArray(msg.payload?.tasks)) setTasks(scopeListToVenue<Task>(msg.payload.tasks, restoredScope), msg.version);
        if (Array.isArray(msg.payload?.events)) setEvents(scopeListToVenue<KosherEvent>(msg.payload.events, restoredEventScope));
        if (Array.isArray(msg.payload?.users)) setKnownUsers(msg.payload.users);
        setIsDemoCleared(false);
        showToast('Demo facilities and checklists have been restored.');
      }
    });

    return () => {
      unsubStatus();
      unsubMsg();
    };
  }, [currentUser?.id, currentUser?.email, currentUser?.name, currentUser?.role, currentVenue?.id]);

  // Update Task Status (Optimistic + REST + WebSocket broadcast)
  const handleUpdateStatus = async (taskId: string, status: TaskStatus, isCompleted: boolean): Promise<boolean> => {
    if (!currentUser) {
      showToast('Please sign in to update task statuses.');
      return false;
    }
    if (!canUserFillTasks(currentUser)) {
      showToast('You do not have permission to complete tasks.');
      return false;
    }
    const now = new Date().toISOString();
    // Snapshot for rollback: if the write fails we restore this instead of
    // leaving the optimistic state (or, worse, replacing the task with an error body).
    const previousTask = tasks.find((t) => t.id === taskId);

    // Optimistic local update: if completed, log user attribution; if cancelled/incomplete, delete the log
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              currentStatus: status,
              isCompleted,
              updatedByEmail: isCompleted ? currentUser.email : null,
              updatedByName: isCompleted ? currentUser.name : null,
              updatedAt: isCompleted ? now : null,
            }
          : t
      )
    );

    const result = await apiWrite(`/api/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentStatus: status,
        isCompleted,
        userEmail: currentUser.email,
        userName: currentUser.name,
      }),
    });
    if (result.ok) {
      // Ensure sync
      setTasks((prev) => prev.map((t) => (t.id === taskId ? result.data : t)), result.version);
      return true;
    } else {
      if (previousTask) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? previousTask : t)));
      }
      console.error('Failed to update task status:', result.error);
      showToast(result.error || 'Could not update the task status.');
      return false;
    }
  };

  // Update Task Notes
  // ROUND 5: baselineVersion is the version the notes editor rendered from
  // (captured when the editor opened). It travels as expectedVersion — never
  // the latest version heard over WebSocket after the editor rendered.
  const handleUpdateNotes = async (taskId: string, notes: string, baselineVersion?: number) => {
    if (!currentUser) {
      showToast('Please sign in to update task notes.');
      return;
    }
    if (!canUserFillTasks(currentUser)) {
      showToast('You do not have permission to update task notes.');
      return;
    }
    const now = new Date().toISOString();
    // Snapshot for rollback if the write fails.
    const previousTask = tasks.find((t) => t.id === taskId);

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              notes,
              updatedByEmail: currentUser.email,
              updatedByName: currentUser.name,
              updatedAt: now,
            }
          : t
      )
    );

    const result = await apiWrite(`/api/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notes,
        userEmail: currentUser.email,
        userName: currentUser.name,
      }),
      // Write baseline = what the notes editor showed, captured at open.
      ...(baselineVersion !== undefined ? { expectedVersion: baselineVersion } : {}),
      // Preserve the notes if the client is stale (428) — the required
      // refresh must not silently discard them.
      draft: {
        key: `task-notes:${taskId}`,
        label: `Task notes for "${previousTask?.title || taskId}"`,
        data: () => ({ notes, userEmail: currentUser.email, userName: currentUser.name }),
      },
    });
    if (!result.ok) {
      if (previousTask) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? previousTask : t)));
      }
      console.error('Failed to update notes:', result.error);
      showToast(result.error || 'Could not save the notes.');
    }
  };

  // Log one repeatable check-in on a task (inputType 'check_in')
  const handleCheckIn = async (taskId: string, photoData?: string, photoCaption?: string) => {
    if (!currentUser) {
      showToast('Please sign in to log checks.');
      return;
    }
    if (!canUserFillTasks(currentUser)) {
      showToast('You do not have permission to log checks.');
      return;
    }
    // CHECKINPHOTO: over the photo cap → nothing is sent; pick another photo.
    if (checkInPhotoTooLarge(photoData)) {
      showToast(CHECKIN_PHOTO_TOO_LARGE);
      return;
    }
    const beforeIds = new Set<string>((tasks.find((t) => t.id === taskId)?.checkIns || []).map((c) => c.id));
    const now = new Date().toISOString();
    const optimistic = {
      id: `checkin-local-${Date.now()}`,
      byName: currentUser.name,
      byEmail: currentUser.email,
      at: now,
      photoData,
      photoCaption,
    };

    // Optimistic local update
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              checkIns: [...(t.checkIns || []), optimistic],
              updatedByEmail: currentUser.email,
              updatedByName: currentUser.name,
              updatedAt: now,
            }
          : t
      )
    );

    const result = await apiWrite(`/api/tasks/${taskId}/check-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userEmail: currentUser.email,
        userName: currentUser.name,
        photoData,
        photoCaption,
      }),
    });
    if (result.ok) {
      // CHECKINPHOTO: keep the photo we just sent for its stored id (no reload);
      // if the server logged the check without its photo, say so.
      const photoNote = photoData ? afterCheckInWithPhoto(beforeIds, result.data, currentUser.email, photoData) : null;
      // Ensure sync (server is the source of truth for the check-in list)
      setTasks((prev) => prev.map((t) => (t.id === taskId ? result.data : t)), result.version);
      if (photoNote) showToast(photoNote);
    } else {
      // Roll back the optimistic check-in so it doesn't linger as if logged.
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, checkIns: (t.checkIns || []).filter((c) => c.id !== optimistic.id) }
            : t
        )
      );
      console.error('Failed to log check-in:', result.error);
      showToast(result.error || 'Could not log the check.');
    }
  };

  // Remove one check-in entry (tapped by mistake).
  const handleRemoveCheckIn = async (taskId: string, checkInId: string) => {
    if (!currentUser) return;
    // Snapshot the removed entry so we can restore it if the delete fails.
    const removedCheckIn = tasks
      .find((t) => t.id === taskId)
      ?.checkIns?.find((c) => c.id === checkInId);
    // Optimistic local update
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, checkIns: (t.checkIns || []).filter((c) => c.id !== checkInId) }
          : t
      )
    );
    const result = await apiWrite(`/api/tasks/${taskId}/check-in/${checkInId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userEmail: currentUser.email }),
    });
    if (result.ok) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? result.data : t)), result.version);
    } else {
      if (removedCheckIn) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId ? { ...t, checkIns: [...(t.checkIns || []), removedCheckIn] } : t
          )
        );
      }
      console.error('Failed to remove check-in:', result.error);
      showToast(result.error || 'Could not remove that check.');
    }
  };

  // Venue Management Handlers
  const handleSelectVenue = (venueId: string) => {
    const target = venues.find((v) => v.id === venueId);
    if (!target || !currentUser) return;
    if (currentUser.role !== 'admin' && !eligibleVenues.some((v) => v.id === venueId)) return;
    if (venueId !== currentVenue?.id) {
      requestContext.current.generation += 1;
      setTasks([]);
      setShiftsByVenue({});
      setHistoryLogs([]);
      setEvents([]);
      setKnownUsers([]);
    }
    setCurrentVenueId(venueId);
    if (typeof window !== 'undefined') {
      localStorage.setItem(venueStorageKey(currentUser), venueId);
    }
    showToast(`Switched to platform: ${target.name}`);
  };

  const handleVenueCreated = (newVenue: Venue) => {
    if (adminHome) setAdminHomeReloadKey((key) => key + 1);
    // Dedupe by id: guards against a VENUE_CREATED broadcast (or double
    // submit) landing before/after this local append.
    setVenues((prev) => (prev.some((v) => v.id === newVenue.id) ? prev : [...prev, newVenue]));
    setCurrentVenueId(newVenue.id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('selected_venue_id', newVenue.id);
    }
    showToast(`${newVenue.name} is ready.`);
  };

  const handleDeleteVenue = async (venueId: string) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast('Only administrators can remove kosher venues.');
      return;
    }
    try {
      const result = await apiWrite(`/api/venues/${venueId}?userEmail=${encodeURIComponent(currentUser.email)}`, {
        method: 'DELETE',
      });
      if (!result.ok) throw new Error(result.error || 'Failed to delete venue platform');
      setVenues((prev) => prev.filter((v) => v.id !== venueId));
      if (currentVenueId === venueId) {
        const remaining = venues.filter((v) => v.id !== venueId);
        if (remaining.length > 0) {
          setCurrentVenueId(remaining[0].id);
          localStorage.setItem('selected_venue_id', remaining[0].id);
        }
      }
      showToast('Kosher venue platform removed.');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete venue');
    }
  };

  // Save Task (Create or Edit). Returns true only when the server confirmed the
  // write — the TaskModal stays open on failure so the user's input is preserved.
  // ROUND 5: opts.baselineVersion is the version the edit form rendered from
  // (captured when the modal opened). It travels as expectedVersion — never
  // the latest version heard over WebSocket after the form rendered.
  const handleSaveTask = async (taskData: Partial<Task>, opts?: { baselineVersion?: number }): Promise<boolean> => {
    if (!currentUser || !canUserAssignTasks(currentUser)) {
      showToast('You do not have permission to create or edit assignments.');
      return false;
    }

    if (taskData.id) {
      // Edit
      const result = await apiWrite(`/api/tasks/${taskData.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...taskData,
          venueId: currentVenue?.id,
          userEmail: currentUser.email,
        }),
        // Write baseline = what the form showed, captured at modal open.
        ...(opts?.baselineVersion !== undefined ? { expectedVersion: opts.baselineVersion } : {}),
        // Preserve the edit if the client is stale (428) — the modal stays
        // open on failure, and the draft survives the required refresh.
        draft: {
          key: `task-edit:${taskData.id}`,
          label: `Task edit for "${taskData.title || taskData.id}"`,
          data: () => ({ ...taskData, venueId: currentVenue?.id, userEmail: currentUser.email }),
        },
      });
      if (!result.ok) {
        console.error('Failed to edit task:', result.error);
        showToast(result.error || 'Could not update the assignment.');
        return false;
      }
      const updated = result.data;
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)), result.version);
      return true;
    }
    // Create
    const result = await apiWrite('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...taskData,
        venueId: currentVenue?.id,
        createdByEmail: currentUser.email,
        userEmail: currentUser.email,
      }),
    });
    if (!result.ok) {
      console.error('Failed to create task:', result.error);
      showToast(result.error || 'Could not create the assignment.');
      return false;
    }
    const created = result.data;
    // Dedupe by id: the TASK_CREATED broadcast can arrive before the
    // POST resolves, in which case the task is already in state.
    setTasks((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]), result.version);
    return true;
  };

  const handleSaveManyTasks = async (drafts: Partial<Task>[], operationId?: string): Promise<boolean> => {
    if (!currentUser || !canUserAssignTasks(currentUser)) return false;
    const result = await saveTaskBatch(drafts, taskToEdit?.venueId || taskEditorVenueId || currentVenue?.id || '', currentUser.email, operationId);
    if (!result.ok) { showToast(result.error || 'Could not create the assignments.'); return false; }
    const created = result.data;
    setTasks((prev) => [...prev, ...created.filter((task) => !prev.some((t) => t.id === task.id))], result.version);
    return true;
  };

  // Delete Task
  const handleDeleteTask = async (taskId: string) => {
    if (!currentUser || !canUserAssignTasks(currentUser)) {
      showToast('You do not have permission to delete assignments.');
      return;
    }
    setConfirmModalConfig({
      isOpen: true,
      title: 'Delete Assignment?',
      message: 'Are you sure you want to delete this daily inspection assignment? This action cannot be undone.',
      confirmText: 'Delete Assignment',
      cancelText: 'Cancel',
      variant: 'danger',
      icon: 'trash',
      onConfirm: async () => {
        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        const result = await apiWrite(`/api/tasks/${taskId}?userEmail=${encodeURIComponent(currentUser.email)}`, { method: 'DELETE' });
        if (!result.ok) {
          console.error('Failed to delete task:', result.error);
          showToast(result.error || 'Could not delete the assignment.');
          return;
        }
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        showToast('Assignment removed');
      },
    });
  };

  // Manual Reset Daily Board (Admin Only)
  const handleResetDailyBoard = async () => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast('Only administrators can reset the daily board.');
      return;
    }
    const venueName = currentVenue ? currentVenue.name : 'Current Venue';
    setConfirmModalConfig({
      isOpen: true,
      title: `Reset Daily Board for "${venueName}"?`,
      message: `Start a fresh day. Current shift completion marks and inspection notes will be archived into the History Log and cleared for a fresh shift.`,
      confirmText: 'Reset board now',
      cancelText: 'Keep Current Shift',
      variant: 'warning',
      icon: 'rotate',
      onConfirm: async () => {
        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        const result = await apiWrite('/api/reset-daily', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            resetBy: currentUser.name,
            userEmail: currentUser.email,
            venueId: currentVenue?.id 
          }),
        });
        if (!result.ok) {
          console.error('Failed to reset daily board:', result.error);
          showToast(result.error || 'Could not reset the daily board.');
          return;
        }
        const data = result.data;
        if (data.tasks) setTasks(data.tasks, result.version);
        if (data.snapshot) setHistoryLogs((prev) => [data.snapshot, ...prev]);
        showToast(`Daily board for "${venueName}" has been reset and archived!`);
      },
    });
  };

  // Restore Demonstration Facilities and Checklists (Admin Only)
  const handleRestoreDemo = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const result = await apiWrite('/api/admin/restore-demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userEmail: currentUser.email }),
    });
    if (!result.ok) {
      console.error('Failed to restore demo data:', result.error);
      showToast(result.error || 'Failed to restore demo data.');
      return;
    }
    const data = result.data;
    if (data.success) {
      if (Array.isArray(data.venues)) {
        setVenues(data.venues);
        if (data.venues.length > 0) setCurrentVenueId(data.venues[0].id);
      }
      if (Array.isArray(data.tasks)) setTasks(data.tasks, result.version);
      if (Array.isArray(data.events)) setEvents(data.events);
      if (Array.isArray(data.users)) setKnownUsers(data.users);
      setIsDemoCleared(false);
      showToast('Demonstration data restored!');
    } else {
      showToast(data.error || 'Failed to restore demo data.');
    }
  };

  // Add new user to team roster
  const handleAddUser = async (userData: AddMemberInput): Promise<void | AddMemberInvite> => {
    const result = await apiWrite('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...userData,
        adminEmail: currentUser.email,
        ...(currentUser.role === 'admin' ? {} : { venueId: userData.venueId || currentVenue?.id }),
      }),
    });
    if (!result.ok) {
      throw Object.assign(new Error(result.error || 'Failed to add team member'), { code: result.code });
    }
    const data = result.data;
    // Item 10i: Phase C ON — the server made an invite (no user yet).
    if (data && data.pending === true) {
      const link = fullInviteLink(data.link, inviteLinkOrigin(data.linkOrigin));
      if (!link) throw new Error('The invite was made, but its link is missing. Please try again.');
      return { link, name: String(data.invite?.name || userData.name), email: String(data.invite?.email || userData.email) };
    }
    // Dedupe by id: the USERS_UPDATED broadcast can arrive before the
    // POST resolves, in which case the member is already in state.
    setKnownUsers((prev) => (prev.some((u) => u.id === data.user.id) ? prev : [...prev, data.user]));
    showToast(`Added new team member: ${data.user.name} (${data.user.email})`);
  };

  // Update existing user (role, permissions)
  const handleUpdateUser = async (userId: string, updates: { role?: UserRole; permissions?: { canFillTasks?: boolean; canAssignTasks?: boolean }; kioskPin?: string }) => {
    const result = await apiWrite(`/api/users/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...updates,
        adminEmail: currentUser.email,
      }),
    });
    if (!result.ok) {
      throw new Error(result.error || 'Failed to update user');
    }
    const data = result.data;
    setKnownUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
    if (currentUser && currentUser.id === userId) {
      setCurrentUser(data.user);
    }
    // QA2 #28: say what was saved.
    const who = (data.user.name || '').trim().split(/\s+/)[0] || data.user.name;
    if (updates.kioskPin !== undefined) {
      if (updates.kioskPin) showToast(`Kiosk code saved for ${who}`);
    } else if ((updates as { phoneNumber?: string }).phoneNumber !== undefined && updates.role === undefined && updates.permissions === undefined) {
      showToast(`Phone number saved for ${who}`);
    } else {
      showToast(`Updated ${data.user.name}`);
    }
  };

  // Delete/Remove user from team roster
  const handleDeleteUser = async (userId: string) => {
    const result = await apiWrite(`/api/users/${userId}?adminEmail=${encodeURIComponent(currentUser.email)}`, { method: 'DELETE' });
    if (!result.ok) {
      throw new Error(result.error || 'Failed to delete user');
    }
    setKnownUsers((prev) => prev.filter((u) => u.id !== userId));
    showToast('Member removed from team roster');
  };

  // Event handlers
  const handleEventCreated = (newEvent: KosherEvent) => {
    setEvents((prev) => [newEvent, ...prev.filter((e) => e.id !== newEvent.id)]);
    showToast(`Kosher Event registered: "${newEvent.title}"`);
    setCreateEventVenueId(null);
    // From the agency Events screen: stay there and show the new event in the list.
    if (isAgencyEventsOpen) { setAgencyEventsReload((k) => k + 1); return; }
    setIsEventsModalOpen(true);
  };

  const handleToggleEventTask = async (
    eventId: string,
    taskId: string,
    isCompleted: boolean,
    notes?: string
  ) => {
    try {
      const result = await apiWrite(`/api/events/${eventId}/tasks/${taskId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isCompleted,
          notes,
          userEmail: currentUser?.email,
          userName: currentUser?.name,
        }),
      });

      if (!result.ok) {
        throw new Error(result.error || 'Failed to update event task status');
      }

      const data = result.data;
      if (data.event) {
        setEvents((prev) => prev.map((e) => (e.id === data.event.id ? data.event : e)));
      }
    } catch (err: any) {
      showToast(err.message || 'Error updating event task');
    }
  };

  const handleUpdateEvent = async (updatedEvent: KosherEvent) => {
    try {
      const result = await apiWrite(`/api/events/${updatedEvent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...updatedEvent,
          userEmail: currentUser?.email,
          userName: currentUser?.name,
        }),
      });
      if (!result.ok) throw new Error(result.error || 'Failed to update event');
      const data = result.data;
      setEvents((prev) => prev.map((e) => (e.id === data.event.id ? data.event : e)));
      showToast('Event updated successfully');
    } catch (err: any) {
      showToast(err.message || 'Error updating event');
    }
  };

  // Item 7: copy an event. The server builds the copy (task names only, never
  // assignments) and answers only after the write is saved (rule BR).
  const handleCopyEvent = async (
    eventId: string,
    title: string,
    date: string,
    operationId: string
  ): Promise<string | null> => {
    try {
      const result = await apiWrite(`/api/events/${eventId}/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, date }),
        operationId,
      });
      if (!result.ok) return result.error || 'Could not copy the event. Please try again.';
      const created = (result.data?.event || result.data) as KosherEvent | undefined;
      if (!created?.id) return 'Could not copy the event. Please try again.';
      setEvents((prev) => [created, ...prev.filter((e) => e.id !== created.id)]);
      setCopySourceEvent(null);
      setFocusEventId(created.id);
      showToast('Event copied. No one is assigned yet.');
      return null;
    } catch (err: any) {
      return err?.message || 'Could not copy the event. Please try again.';
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    setConfirmModalConfig({
      isOpen: true,
      title: 'Delete Kosher Event?',
      message: 'Are you sure you want to remove this event schedule? This will delete the event assignment and checklist.',
      confirmText: 'Delete Event',
      cancelText: 'Cancel',
      variant: 'danger',
      icon: 'trash',
      onConfirm: async () => {
        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        try {
          const result = await apiWrite(`/api/events/${eventId}`, { method: 'DELETE' });
          if (!result.ok) throw new Error(result.error || 'Failed to delete event');
          setEvents((prev) => prev.filter((e) => e.id !== eventId));
          showToast('Event notification deleted');
        } catch (err: any) {
          showToast(err.message || 'Error deleting event');
        }
      },
    });
  };

  // Statistics calculation
  // The progress header reads "Today": it always counts today's tasks, also while an editor browses "All days".
  const { totalTasks, completedTasks, completionRate, myTotal, myCompleted } = shiftFilterCounts(
    todayTasks, selectedShift, shiftsByVenue[currentVenue?.id || ''] || [],
    (task) => isMyTask(task, currentUser, taskOccurrenceDate(task)),
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    dayTasks.forEach((t) => {
      for (const c of taskCategories(t)) set.add(c);
    });
    return Array.from(set);
  }, [dayTasks]);

  const shiftCategoryTasks = useMemo(() => dayTasks.filter((task) => matchesShiftFilter(
    task, selectedShift, shiftsByVenue[currentVenue?.id || ''] || [],
  )), [dayTasks, selectedShift, shiftsByVenue, currentVenue?.id]);
  const categoryCounts = useMemo(() => countTaskCategories(shiftCategoryTasks, categories), [shiftCategoryTasks, categories]);

  // A picked category that vanished from the board (e.g. after a venue switch) would hide everything with no chip lit.
  useEffect(() => {
    setSelectedCategories((prev) => pruneCategories(prev, categories));
  }, [categories]);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return dayTasks.map((task) => taskWithShiftTimes(task, shiftsById, effectiveDayView === 'all' ? undefined : taskWeekday(task))).filter((task) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = task.title.toLowerCase().includes(q);
        const matchesDesc = (task.description || '').toLowerCase().includes(q);
        const matchesNotes = (task.notes || '').toLowerCase().includes(q);
        const matchesCategory = taskCategories(task).some((c) => c.toLowerCase().includes(q));
        const matchesWorker = (task.updatedByName || task.updatedByEmail || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesNotes && !matchesCategory && !matchesWorker) {
          return false;
        }
      }

      if (!matchesShiftFilter(task, selectedShift, shiftsByVenue[currentVenue?.id || ''] || [])) return false;

      // Category filter — with several chips picked, a task must carry every one (AND)
      if (!matchesCategories(task, selectedCategories)) {
        return false;
      }

      // Tab filter
      if (activeTabFilter === 'mine') {
        if (!isMyTask(task, currentUser, taskOccurrenceDate(task))) return false;
      } else if (activeTabFilter === 'pending') {
        if (task.isCompleted) return false;
      } else if (activeTabFilter === 'completed') {
        if (!task.isCompleted) return false;
      }

      return true;
    });
  }, [dayTasks, shiftsById, selectedShift, shiftsByVenue, currentVenue?.id, effectiveDayView, taskWeekday, searchQuery, selectedCategories, activeTabFilter, currentUser?.email, currentUser?.role, currentVenueTimeZone, taskOccurrenceDate]);

  // #185 sorts two independent task times by their earliest time. A shift is
  // one window: use its start for ordering, then restore its full display window.
  const displayWeekday = effectiveDayView === 'all' ? undefined : taskWeekday;
  const sortProjection = useMemo(() => shiftSortProjection(filteredTasks, shiftsById, displayWeekday), [filteredTasks, shiftsById, displayWeekday]);
  const sortedTasks = useMemo(() => restoreShiftWindows(sortTasksByTime<Task>(sortProjection), shiftsById, displayWeekday), [sortProjection, shiftsById, displayWeekday]);
  const sections = useMemo(() => effectiveDayView === 'all'
    ? groupTasksByDay<Task>(sortProjection, todayYmd).map((section) => {
      const weekday = /^weekday-[0-6]$/.test(section.key) ? Number(section.key.slice(-1)) : undefined;
      const projected = shiftSortProjection(section.tasks, shiftsById, weekday);
      return { ...section, tasks: restoreShiftWindows(sortTasksByTime(projected), shiftsById, weekday) };
    }) : undefined,
  [sortProjection, shiftsById, effectiveDayView, todayYmd]);

  // Open Task Modal
  // 12a-c (RV2): every way into the task editor records the venue it is for.
  const openTaskEditor = (task: Task | null) => {
    setTaskToEdit(task);
    setTaskEditorVenueId(task?.venueId || currentVenue?.id || null);
    setIsTaskModalOpen(true);
  };

  const handleOpenCreateTask = () => {
    if (!currentUser) {
      showToast('Please sign in first.');
      return;
    }
    if (!canUserAssignTasks(currentUser)) {
      showToast('Permission required. You do not have permission to assign or create new tasks.');
      return;
    }
    openTaskEditor(null);
  };

  // Sign Out Handler
  // Set just before a call (invite page, a new password was just chosen): the same full sign-out of whoever
  // was signed in on this browser, without the "Signed out" toast and without opening the sign-in form.
  const quietLogoutRef = useRef(false);
  const handleLogout = () => {
    clearLogoCache();
    const quiet = quietLogoutRef.current;
    quietLogoutRef.current = false;
    // Kiosk QR: a tablet that signs out shows its QR screen again.
    if (kioskMode) setKioskSignIn('qr');
    // Domains PR B: a site refusal leaves the signed-in screens WITHOUT a server
    // sign-out and without the "Signed out" toast (the server already refused
    // that session on this address and apiFetch cleared it).
    const serverSignOut = !siteLeaveRef.current;
    // Item 11: end this session on the server first (POST /api/auth/logout with
    // the token), then forget the token below. Best effort: offline or any
    // error still signs out on this device. After a 401 the token is already
    // gone and nothing is sent.
    if (serverSignOut) void endServerSession(getSessionToken());
    setIsAgencyLogoOpen(false);
    userRequestContext.current.generation += 1;
    requestContext.current.generation += 1;
    setEvents([]);
    setKnownUsers([]);
    setIsVenueSwitcherOpen(false);
    setAdminHome(false);
    setFreshInstallFor(null);
    setCurrentUser(null);
    setCurrentVenueId(null);
    setVenues([]);
    setVenuesLoadedKey(null);
    setVenuesLoadFailed(false);
    venuesFailures.current = 0;
    setTasks([]);
    setShiftsByVenue({});
    setHistoryLogs([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('current_user');
      localStorage.removeItem('selected_venue_id');
      forgetSavedScreens();
    }
    clearSession();
    realtimeSocket.disconnect();
    // In kiosk mode the tablet returns to the PIN screen; anywhere else signing
    // out opens the sign-in form (not the home page).
    if (!quiet) {
      if (!kioskMode) setAuthView('auth');
      if (serverSignOut) showToast('Signed out successfully.');
    }
  };

  // 12a-c: a kiosk person's time at this venue ended (WS KIOSK_SESSION_ENDED or
  // a 401 with that code): back to the name list, the tablet stays paired.
  kioskSessionEndedRef.current = () => {
    if (!isKiosk || !currentUser) return;
    handleLogout();
    setToastMessage(null);
    setKioskNotice(END_DATE_TEXT.kioskEnded);
  };

  // A kiosk with no paired device never shows a signed-in person: only the
  // pairing screen (Don, Oct 26). Any person still here (a restored session,
  // an older build's leftovers) is signed out quietly on this device.
  const kioskUnpairedUser = isKiosk && !kioskDevice && !!currentUser;
  useEffect(() => {
    if (!kioskUnpairedUser) return;
    quietLogoutRef.current = true;
    handleLogout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kioskUnpairedUser]);

  // 11b-c: the menu entry shows when this account may add one or already has one;
  // the one-time offer follows a password sign-in on a phone that can use Face ID,
  // when none of this person's passkeys works on THIS address (FACEID2).
  useEffect(() => {
    // A sign-out or another sign-in starts from nothing: no list, no row, no offer.
    setIsPasskeysOpen(false);
    setPasskeyMenu(false);
    setPasskeyOfferFor(null);
    setPasskeyCheckFor(null);
    setPasskeyOfferPending(false);
    setFreshInstallFor((id) => !isKiosk && id === currentUser?.id ? id : null);
    if (isKiosk || !currentUser?.id) { if (isKiosk) clearPasswordSignInMark(); return; }
    const userId = currentUser.id;
    // Only this account's own password sign-in on this tab, inside the proof window.
    const offerUntil = takePasswordSignInMark(userId);
    let live = true;
    setPasskeyOfferPending(true);
    listPasskeys().then(async (l) => {
      if (!live) return;
      setPasskeyMenu(l.canAdd || l.passkeys.length > 0);
      if (offerUntil !== null && isPhoneLike() && l.canAdd && !hasPasskeyForThisAddress(l) && !offerDismissed(userId) && await platformPasskeyAvailable()) {
        if (live && Date.now() < offerUntil && currentAccountId() === userId) setPasskeyOfferFor(userId);
      }
    }).catch(() => { /* unread: the row stays hidden; never a sign-out from here */ }).finally(() => {
      if (live) { setPasskeyOfferPending(false); setPasskeyCheckFor(userId); }
    });
    return () => { live = false; };
  }, [currentUser?.id, isKiosk]);

  const handleLoginSuccess = (user: User) => {
    setFreshInstallFor(!isKiosk ? user.id : null);
    userRequestContext.current.generation += 1;
    requestContext.current.generation += 1;
    setVenues([]);
    setVenuesLoadedKey(null);
    setVenuesLoadFailed(false);
    venuesFailures.current = 0;
    setTasks([]);
    setShiftsByVenue({});
    setHistoryLogs([]);
    setEvents([]);
    setKnownUsers([]);
    setIsVenueSwitcherOpen(false);
    setAdminHome(!isKiosk && user.role === 'admin');
    if (!isKiosk && user.role === 'admin') setAdminHomeReloadKey((key) => key + 1);
    setCurrentUser(user);
    setCurrentVenueId(null);
    // Reconnect real-time socket with the new session token.
    realtimeSocket.reconnect();
    // Mashgichim land straight on their own assignments
    if (user && (user.role === 'mashgiach' || user.role === 'worker')) {
      setActiveTabFilter('mine');
    } else {
      setActiveTabFilter('all');
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('current_user', JSON.stringify(user));
      localStorage.removeItem('selected_venue_id');
    }
    showToast(`Welcome to ${user.agencyName || 'Shutfey'}, ${user.name}!`);
  };

  // Domains PR B (plan 2h): "not on this address" comes before everything; an
  // unknown address shows it at once. The button goes to the Shutfey address
  // the server named (never one taken from this page's URL). No auto-redirect.
  const refusalShown: SiteRefusal | null = siteRefusal ?? (site?.site === 'unknown' ? { code: 'SITE_NOT_SET_UP', sharedOrigin: site.sharedOrigin } : null);
  if (refusalShown) {
    return (
      <SiteRefusedScreen
        code={refusalShown.code}
        agency={siteAgency}
        sharedOrigin={sharedOriginFor(site, refusalShown)}
        onBack={refusalShown.code === 'WRONG_SITE' && site?.site !== 'unknown' ? () => {
          try { window.history.replaceState(null, '', '/'); } catch { /* ignore */ }
          setInvitePage(false);
          setResetPage(false);
          setSiteRefusal(null);
          if (!kioskMode) { setAuthInitialMode('login'); setAuthView('auth'); }
        } : undefined}
      />
    );
  }
  // On an address that is not a Cloud Run or local one, the signed-out screens
  // wait (briefly) for /api/site so a person never sees the wrong brand (the
  // invite page too, signed in or not).
  if (!site && (!currentUser || (invitePage && !isKiosk))) {
    return <div data-site-loading className="min-h-screen bg-paper" />;
  }

  // Item 10i: the invite page comes first, signed in or not (not on a kiosk tablet).
  if (invitePage && !isKiosk) {
    const leaveInvitePage = () => {
      try { window.history.replaceState(null, '', '/'); } catch { /* ignore */ }
      setInvitePage(false);
    };
    return (
      <InvitePage
        token={inviteToken}
        onLoginSuccess={(user) => { leaveInvitePage(); handleLoginSuccess(user); }}
        onLeave={() => {
          leaveInvitePage();
          if (!currentUser) { setAuthInitialMode('login'); setAuthView('auth'); }
        }}
        onPasswordChosen={() => {
          // Don, Oct 23: a new password signs nobody in. Whoever was signed in on this browser is signed out
          // (fully, quietly); the person lands on this address's welcome page (agency address) or home page
          // (shared address; today's sign-in form only where the home page is not allowed), also in the
          // installed app, and signs in there.
          leaveInvitePage();
          if (currentUser) { quietLogoutRef.current = true; handleLogout(); }
          setAuthInitialMode('login');
          setAuthView('landing');
          try { window.scrollTo(0, 0); } catch { /* ignore */ }
          showToast(PASSWORD_SET_TOAST, 9000);
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        site={siteAgency}
      />
    );
  }

  // 10L: the reset page comes first too, signed in or not (not on a kiosk tablet).
  if (resetPage && !isKiosk) {
    const leaveResetPage = () => {
      try { window.history.replaceState(null, '', '/'); } catch { /* ignore */ }
      setResetPage(false);
    };
    return (
      <ResetPage
        token={resetToken}
        onLoginSuccess={(user) => { leaveResetPage(); handleLoginSuccess(user); }}
        onLeave={() => {
          leaveResetPage();
          if (!currentUser) { setAuthInitialMode('login'); setAuthView('auth'); }
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
    );
  }

  // Kiosk QR sign-in: the tablet-link page. Signed in: approve on open (no tap). Signed out:
  // the sign-in form first, then this page again with the same code (this tab only).
  if (kqrPage && !isKiosk) {
    const leaveKqrPage = () => {
      clearPendingKqr();
      try { window.history.replaceState(null, '', '/'); } catch { /* ignore */ }
      setKqrPage(false);
      setKqrCode(null);
    };
    if (currentUser) {
      return (
        <KioskQrPhone
          code={kqrCode}
          user={currentUser}
          agencyName={siteAgency ? (siteAgency.brandName || siteAgency.name) : (currentUser.agencyName || '')}
          onLeave={leaveKqrPage}
          onScanAgain={() => { leaveKqrPage(); setTabletSheet('scan'); }}
        />
      );
    }
    return (
      <div data-kqr-signin className="min-h-screen bg-paper text-ink flex flex-col transition-colors">
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          initialMode="login"
          onBack={() => { leaveKqrPage(); setAuthView(siteAgency || homePageAllowed() ? 'landing' : 'auth'); }}
          site={siteAgency}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
        />
      </div>
    );
  }

  const openKioskSetupGuide = () => setKioskSetupGuideOpen(true);
  const openKioskLockGuide = (device?: KioskDeviceFamily) => {
    setKioskSetupGuideOpen(false);
    setKioskLockGuideDevice(device);
    setKioskLockGuideOpen(true);
  };
  const closeKioskLockGuide = () => {
    setKioskLockGuideOpen(false);
    setPostPairPrompt(null);
  };
  const kioskGuideModals = (
    <>
      <KioskSetupGuideModal isOpen={kioskSetupGuideOpen} onClose={() => setKioskSetupGuideOpen(false)}
        onOpenLockGuide={openKioskLockGuide} />
      <KioskLockGuideModal isOpen={kioskLockGuideOpen} onClose={closeKioskLockGuide}
        initialDevice={kioskLockGuideDevice} pairedVenueName={postPairPrompt?.venueName}
        onDoneToKiosk={closeKioskLockGuide} />
    </>
  );

  // Public screens: the landing home page opens first; auth form on demand.
  // Require authentication to view tasks and shift operations
  // A kiosk with no paired device and a person still here: a blank frame until the quiet sign-out above runs
  // (one render), then the pairing screen below. Never a signed-in screen.
  if (kioskUnpairedUser) {
    return <div data-kiosk-clearing className="min-h-screen bg-paper" />;
  }
  if (!currentUser) {
    // Kiosk tablets pair once, then go straight to their venue's PIN screen.
    if (isKiosk) {
      const detectedDevice = postPairPrompt ? detectKioskDevice() : null;
      return (
        <div className="min-h-screen bg-paper text-ink flex flex-col transition-colors">
          {toastMessage && (
            <div className="fixed bottom-5 right-5 z-50 bg-ink text-paper text-xs font-semibold px-4 py-3 rounded-2xl tactile-4 border border-line-strong flex items-center gap-2 animate-slide-up">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{toastMessage}</span>
            </div>
          )}
          {kioskGuideModals}
          {kioskDevice && postPairPrompt && (
            <section aria-labelledby="kiosk-pair-lock-title" className="mx-auto mt-4 w-full max-w-lg px-4">
              <div className="space-y-2 rounded-2xl border border-gold bg-surface p-4 e1">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-ok-bg px-3 py-1 text-sm font-bold text-ok">
                  <KioskPairCheck size={16} aria-hidden="true" /> Paired to {postPairPrompt.venueName || 'this venue'}
                </p>
                <h2 id="kiosk-pair-lock-title" className="text-xl font-bold">One last step: review device restrictions</h2>
                <p className="text-sm text-ink-soft">Follow the device-specific steps. Full screen alone is not a security lock.</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openKioskLockGuide()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold-deep px-4 text-sm font-bold text-paper">
                    <BookOpen size={17} aria-hidden="true" />
                    {detectedDevice?.detected ? `Show lock guide (${detectedDevice.detectedLabel})` : 'Show lock guide'}
                  </button>
                  <button type="button" onClick={() => setPostPairPrompt(null)} className="min-h-11 rounded-xl px-3 text-sm font-bold text-ink-soft hover:bg-sunken">
                    Skip for now
                  </button>
                </div>
              </div>
            </section>
          )}
          {!kioskDevice ? (
            <KioskPairing
              onPaired={(device, venueName) => {
                setKioskDeviceState(device);
                setPostPairPrompt({ venueName: venueName ?? null });
              }}
              onOpenSetupGuide={openKioskSetupGuide}
              onExitKiosk={exitKioskMode}
              darkMode={darkMode}
            />
          ) : (
            kioskSignIn === 'qr' && kqrOnServer ? (
              <KioskQrScreen
                notice={kioskNotice}
                onNoticeDone={() => setKioskNotice(null)}
                onLoginSuccess={handleLoginSuccess}
                onUseCode={() => setKioskSignIn('code')}
                onUnavailable={() => setKqrOnServer(false)}
                onUnpaired={() => setKioskDeviceState(null)}
                onExitKiosk={exitKioskMode}
              />
            ) : (
              <KioskLogin
                notice={kioskNotice}
                onNoticeDone={() => setKioskNotice(null)}
                onLoginSuccess={handleLoginSuccess}
                onExitKiosk={exitKioskMode}
                onUnpaired={() => setKioskDeviceState(null)}
                onUseQr={kqrOnServer ? () => setKioskSignIn('qr') : undefined}
                darkMode={darkMode}
              />
            )
          )}
        </div>
      );
    }
    // An agency's own address opens on that agency's welcome page (its own lazy file); "Sign in" opens its
    // branded sign-in (Domains PR B, no registration). The installed app starts on the sign-in (initialAuthView).
    if (authView === 'landing' && siteAgency) {
      const openSignInFromWelcome = () => {
        try { window.scrollTo(0, 0); } catch { /* ignore */ }
        setAuthInitialMode('login');
        setAuthView('auth');
      };
      return (
        <>
          {toastMessage && (
            <div className="fixed bottom-5 right-5 z-50 bg-ink text-paper text-xs font-semibold px-4 py-3 rounded-2xl tactile-4 border border-line-strong flex items-center gap-2 animate-slide-up">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{toastMessage}</span>
            </div>
          )}
          <HomeLandingBoundary onSignIn={openSignInFromWelcome}>
            <Suspense fallback={<div data-home-loading className="min-h-screen bg-paper" />}>
              <AgencyWelcome agency={siteAgency} onSignIn={openSignInFromWelcome} />
            </Suspense>
          </HomeLandingBoundary>
        </>
      );
    }
    // The shared address shows the home page (its own lazy file) until "Sign in" is tapped.
    if (authView === 'landing' && !siteAgency && homePageAllowed()) {
      const openSignInFromHome = () => {
        // The sign-in form opens at the top of the page, not where the home page was scrolled to.
        try { window.scrollTo(0, 0); } catch { /* ignore */ }
        setAuthInitialMode('login');
        setAuthView('auth');
      };
      return (
        <>
          {toastMessage && (
            <div className="fixed bottom-5 right-5 z-50 bg-ink text-paper text-xs font-semibold px-4 py-3 rounded-2xl tactile-4 border border-line-strong flex items-center gap-2 animate-slide-up">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{toastMessage}</span>
            </div>
          )}
          <HomeLandingBoundary onSignIn={openSignInFromHome}>
            <Suspense fallback={<div data-home-loading className="min-h-screen bg-paper" />}>
              <HomeLanding onSignIn={openSignInFromHome} />
            </Suspense>
          </HomeLandingBoundary>
        </>
      );
    }
    return (
      <div className="min-h-screen bg-paper text-ink flex flex-col transition-colors">
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-ink text-paper text-xs font-semibold px-4 py-3 rounded-2xl tactile-4 border border-line-strong flex items-center gap-2 animate-slide-up">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>{toastMessage}</span>
          </div>
        )}
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          initialMode={siteAgency ? 'login' : authInitialMode}
          onBack={siteAgency && isInstalledApp() ? undefined : () => setAuthView('landing')}
          site={siteAgency}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
        />
      </div>
    );
  }

  // QA2 #29: on the board, undoing somebody else's sign-off asks first (your own stays one tap).
  const handleBoardUpdateStatus = async (taskId: string, status: TaskStatus, isCompleted: boolean): Promise<boolean> => {
    const who = signoffUndoBy(tasks.find((t) => t.id === taskId), currentUser, isCompleted);
    if (!who) return handleUpdateStatus(taskId, status, isCompleted);
    setConfirmModalConfig({
      isOpen: true,
      title: signoffUndoTitle(who),
      message: SIGNOFF_UNDO_TEXT,
      confirmText: 'Undo sign-off',
      cancelText: 'Keep it',
      variant: 'warning',
      icon: 'rotate',
      onConfirm: async () => {
        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        await handleUpdateStatus(taskId, status, isCompleted);
      },
    });
    return false;
  };

  const taskTableView = (
    <TaskTableView
      isKiosk={isKiosk}
      hasActiveFilters={hasActiveFilters}
      onClearFilters={clearAllFilters}
      roster={knownUsers}
      shiftsById={shiftsById}
      tasks={sortedTasks}
      sections={sections}
      currentUser={currentUser}
      onUpdateStatus={handleBoardUpdateStatus}
      timeZone={currentVenueTimeZone}
      onUpdateNotes={handleUpdateNotes}
      onEditTask={(task) => {
        if (!canUserAssignTasks(currentUser)) {
          showToast('You do not have permission to edit task definitions.');
          return;
        }
        openTaskEditor(task);
      }}
      onDeleteTask={handleDeleteTask}
      onOpenTaskModal={canUserAssignTasks(currentUser) ? handleOpenCreateTask : undefined}
      onCheckIn={handleCheckIn}
      onRemoveCheckIn={handleRemoveCheckIn}
    />
  );
  const CardBoard = usesMashgiachBoard(currentUser, isKiosk, effectiveDayView) ? MashgiachBoard : TaskCardView;
  const taskCardView = (
    <CardBoard
      headerShifts={venueShifts}
      isKiosk={isKiosk}
      hasActiveFilters={hasActiveFilters}
      onClearFilters={clearAllFilters}
      roster={knownUsers}
      shiftsById={shiftsById}
      tasks={sortedTasks}
      sections={sections}
      currentUser={currentUser}
      onUpdateStatus={handleBoardUpdateStatus}
      timeZone={currentVenueTimeZone}
      onUpdateNotes={handleUpdateNotes}
      onChecklistUpdated={(updated, version) => setTasks((prev, versions) => applyChecklistResponse(prev, updated, version, versions), version)}
      onCheckIn={handleCheckIn}
      onRemoveCheckIn={handleRemoveCheckIn}
      onEditTask={(task) => {
        if (!canUserAssignTasks(currentUser)) {
          showToast('You do not have permission to edit task definitions.');
          return;
        }
        openTaskEditor(task);
      }}
      onDeleteTask={handleDeleteTask}
      onOpenTaskModal={canUserAssignTasks(currentUser) ? handleOpenCreateTask : undefined}
    />
  );

  // Admin "Delete venue" (same confirm on the stats card and the kiosk panel).
  const deleteVenueAction =
    currentUser?.role === 'admin' && currentVenue
      ? () => {
          const targetVenue = currentVenue;
          setConfirmModalConfig({
            isOpen: true,
            title: `Delete "${targetVenue.name}"?`,
            message: `Are you sure you want to delete "${targetVenue.name}" and all its shift assignments and logs? This action cannot be undone.`,
            confirmText: 'Delete Venue',
            cancelText: 'Cancel',
            variant: 'danger',
            icon: 'trash',
            onConfirm: async () => {
              setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
              await handleDeleteVenue(targetVenue.id);
            },
          });
        }
      : undefined;

  const { showBar, showGold } = getPhoneNavState(isKiosk ? null : currentUser, venues.length > 0);
  const dashboardHome = !isKiosk && currentUser.role === 'admin' && adminHome && !((venues.length === 0 || noVenueInScope) && noVenueMessage(currentUser));
  const overdueCard = !isKiosk && currentUser.agencyId && ['admin', 'coordinator', 'mashgiach'].includes(currentUser.role) ? <InspectionOverdueBanner key={`alerts:${currentUser.agencyId}:${currentUser.id}`} membership={`${currentUser.agencyId}:${currentUser.id}`} timeZone={currentUser.agencyTimeZone || DEFAULT_TIME_ZONE} onOpen={() => currentUser.role === 'mashgiach' ? setIsFactoryVisitOpen(true) : setIsFactoriesOpen(true)} /> : null;

  return (
    <div data-phone-layout={!isKiosk ? true : undefined} className={`min-h-screen bg-paper text-ink flex flex-col transition-colors ${showBar || showGold ? 'max-sm:pb-[calc(144px+env(safe-area-inset-bottom))]' : ''}`}>
      {/* Stale-draft banner: changes preserved across the refresh that a
          428 STALE_CLIENT required. Re-apply sends them with a fresh version. */}
      {staleDrafts.length > 0 && (
        <div className="sticky top-0 z-40 bg-amber-100 dark:bg-amber-900 border-b border-amber-300 px-4 py-3">
          {staleDrafts.map((d) => (
            <div key={d.key} className="flex items-center gap-3 text-sm mb-2 last:mb-0">
              <span className="flex-1">
                <strong>Unsaved change preserved:</strong> {d.label}{' '}
                <span className="opacity-70">(saved {new Date(d.savedAt).toLocaleTimeString()})</span>
              </span>
              <button
                onClick={() => handleReapplyDraft(d)}
                className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
              >
                Re-apply
              </button>
              <button
                onClick={() => handleDiscardDraft(d)}
                className="px-3 py-1 rounded-lg border border-amber-400 text-xs"
              >
                Discard
              </button>
            </div>
          ))}
        </div>
      )}
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-ink text-paper text-xs font-semibold px-4 py-3 rounded-2xl tactile-4 border border-line-strong flex items-center gap-2 animate-slide-up">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Kiosk: always-visible End shift button for the wall tablet. With a
          venue, the kiosk panel carries it in its sticky strip instead (D3a). */}
      {isKiosk && venues.length === 0 && (
        <button
          onClick={handleLogout}
          className="fixed bottom-5 left-5 z-50 tactile-4 bg-red-700 text-white text-base font-extrabold font-sans px-6 py-4 rounded-2xl shadow-lg active:scale-95 transition-transform"
        >
          End shift — {currentUser.name.split(' ')[0]}
        </button>
      )}

      {/* Navigation Header (D3c: not on a signed-in kiosk; KioskTaskPanel carries its own calm top bar) */}
      {!isKiosk && (
      <Header
        agencyLogoSrc={agencyLogoSrc}
        isAgencyHome={adminHome}
        onOpenAgencyHome={currentUser.role === 'admin' ? openAgencyHome : undefined}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
        onOpenPasskeys={passkeyMenu ? () => setIsPasskeysOpen(true) : undefined}
        onOpenTabletSignIn={canTabletSignIn && !isKiosk ? () => setTabletSheet('scan') : undefined}
        onOpenAgencySwitcher={memberships.length > 1 ? () => setIsAgencySwitcherOpen(true) : undefined}
        onOpenMergeAccounts={() => setIsMergeAccountsOpen(true)}
        onOpenTaskModal={leaveHomeThen(handleOpenCreateTask)}
        onOpenHistoryModal={leaveHomeThen(() => setIsHistoryModalOpen(true))}
        onOpenEventsModal={() => setIsEventsModalOpen(true)}
        onOpenCreateEvent={() => setIsCreateEventModalOpen(true)}
        onOpenFactoryAudit={SHOW_FACTORY_AUDIT ? () => setIsFactoryAuditOpen(true) : undefined}
        eventsCount={events.length}
        onOpenTeamModal={() => setIsTeamModalOpen(true)}
        onOpenPool={isVenueOwnerLike(currentUser) && !isKiosk ? () => setIsPoolOpen(true) : undefined}
        onOpenOwnerTeam={ownerMayAddManager(currentUser) && !isKiosk ? () => setIsOwnerTeamOpen(true) : undefined}
        onOpenKioskDevices={() => setIsKioskDevicesOpen(true)}
        onOpenKioskGuide={openKioskSetupGuide}
        onResetDailyBoard={handleResetDailyBoard}
        isRealtimeConnected={isRealtimeConnected}
        activeWorkersCount={activeWorkersCount}
        totalWorkersCount={knownUsers.length}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        completionRate={completionRate}
        currentVenue={currentVenue}
        updatesBell={
          currentUser ? (
            <UpdatesBell count={updates.bellCount} onClick={leaveHomeThen(() => updates.setSheetOpen(true))} />
          ) : undefined
        }
        allVenues={venues}
        switchableVenues={eligibleVenues}
        onOpenVenueSwitcher={() => setIsVenueSwitcherOpen(true)}
        onSelectVenue={handleSelectVenue}
        onOpenVenuesDirectory={() => setIsVenuesDirectoryOpen(true)}
        onOpenCreateVenue={() => setIsCreateVenueOpen(true)}
        isDemoCleared={isDemoCleared}
        onRestoreDemo={handleRestoreDemo}
      />
      )}

      {/* 5a: newest unread urgent announcement for this venue */}
      {updates.topUrgent && (
        <UrgentBanner
          item={updates.topUrgent}
          onView={(id) => updates.setSheetOpen(true, 'announcements', id)}
          onDismiss={(id) => updates.dismissUrgent(id)}
        />
      )}

      {/* 5b: newest open High/Critical alert routed to me, until seen */}
      {!updates.topUrgent && updates.topAlert && (
        <UrgentBanner
          item={updates.topAlert}
          kicker="Alert"
          onView={(id) => updates.setSheetOpen(true, 'alerts', id)}
          onDismiss={(id) => updates.dismissAlertBanner(id)}
        />
      )}

      {/* TEAMNOTES2: the kiosk says a private note waits for the signed-in person (a count only) */}
      {isKiosk && updates.kioskPrivate > 0 && (
        <React.Fragment key={`${updatesCtxKey}|${updates.kioskPrivate}`}>
          <KioskPrivateNotice count={updates.kioskPrivate} />
        </React.Fragment>
      )}

      {/* Updates sheet (Announcements | Shift notes | Alerts) */}
      <UpdatesSheet
        open={updates.sheetOpen}
        onClose={() => updates.setSheetOpen(false)}
        activeTab={updates.activeTab}
        onTabChange={updates.setActiveTab}
        unreadAnnouncements={updates.unread.announcements}
        unreadNotes={updates.unread.notes}
        unreadAlerts={isKiosk ? null : updates.unread.alerts}
        overlay={
          readersFor && currentVenue ? (
            <ReadersPanel
              kind={readersFor.kind}
              id={readersFor.id}
              venueId={currentVenue.id}
              title={readersFor.title}
              onClose={() => setReadersFor(null)}
            />
          ) : null
        }
        alerts={
          <AlertsTab
            items={updates.alerts}
            loading={updates.listsLoading}
            unreadIds={new Set(updates.unread.unreadAlertIds)}
            role={currentUser?.role || ''}
            viewerVenueIds={venues.map((v) => v.id)}
            canFillTasks={canUserFillTasks(currentUser)}
            venueId={currentVenue?.id || ''}
            active={updates.sheetOpen && updates.activeTab === 'alerts'}
            highlightId={updates.highlightId}
            receipts={updates.seesReceipts ? (updates.receipts?.alerts ?? {}) : null}
            mutedUntil={updates.mutedUntil}
            onMuteChange={updates.setMutedUntil}
            onMark={updates.markVisible}
            onChanged={() => { void updates.loadLists(); void updates.refreshUnread(); }}
            onOpenReaders={(id, title) => setReadersFor({ kind: 'alert', id, title })}
            draft={updates.alertDraft}
            media={updates.alertMedia}
            draftGen={updates.draftGen}
            onDraftChange={updates.setAlertDraft}
            onMediaChange={updates.setAlertMedia}
            onDiscardDraft={updates.clearAlertDraft}
            onDraftSent={updates.clearAlertDraft}
          />
        }
        announcements={
          <Announcements
            items={updates.announcements}
            loading={updates.listsLoading}
            readOnly={isKiosk}
            canPost={!!currentUser && ['admin', 'coordinator'].includes(currentUser.role)}
            canDelete={(item) =>
              !!currentUser &&
              !!currentVenue &&
              announcementCanDelete(item, currentUser.role, currentVenue.id)
            }
            unreadIds={new Set(updates.unread.unreadAnnouncementIds)}
            currentUserEmail={currentUser?.email || ''}
            currentUserName={currentUser?.name || ''}
            currentUserRole={currentUser?.role || ''}
            venueId={currentVenue?.id || ''}
            active={updates.sheetOpen && updates.activeTab === 'announcements'}
            highlightId={updates.highlightId}
            onMark={updates.markVisible}
            onPosted={() => { void updates.loadLists(); void updates.refreshUnread(); }}
            onDeleted={() => { void updates.loadLists(); void updates.refreshUnread(); }}
            receipts={updates.seesReceipts ? (updates.receipts?.announcements ?? {}) : null}
            onOpenReaders={(id, title) => setReadersFor({ kind: 'announcement', id, title })}
          />
        }
        notes={
          <HandoffNotes
            items={updates.notes}
            loading={updates.listsLoading}
            readOnly={isKiosk}
            privateForYou={isKiosk ? updates.kioskPrivate : 0}
            unreadIds={new Set(updates.unread.unreadNoteIds)}
            venueId={currentVenue?.id || ''}
            currentUserEmail={currentUser?.email || ''}
            currentUserName={currentUser?.name || ''}
            currentUserId={currentUser?.id || ''}
            active={updates.sheetOpen && updates.activeTab === 'notes'}
            canDelete={(note) =>
              !!currentUser &&
              (note.authorEmail === currentUser.email ||
                currentUser.role === 'admin' ||
                (currentUser.role === 'coordinator' && note.venueId === currentVenue?.id))
            }
            onMark={updates.markVisible}
            onPosted={() => { void updates.loadLists(); void updates.refreshUnread(); }}
            onDeleted={() => { void updates.loadLists(); void updates.refreshUnread(); }}
          />
        }
      />

      {/* Main Body */}
      <main className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 ${!isKiosk && !isVenueOwnerLike(currentUser) ? 'max-sm:flex max-sm:flex-col' : ''}`}>
      {!isKiosk && currentUser.agencyId && ['admin', 'coordinator', 'mashgiach'].includes(currentUser.role) && <div className="mb-4 max-sm:order-first">
        {!dashboardHome && overdueCard}
        {['admin', 'coordinator'].includes(currentUser.role) && <div className="px-4 pt-4"><button type="button" className={visitButton} onClick={() => setIsFoodServiceOpen(true)}>Food service</button></div>}
        <div className="px-4 pt-4"><button type="button" className={visitButton} onClick={() => setIsFoodVisitOpen(true)}>Food service visit</button></div>
        {currentUser.role === 'coordinator' && <div className="px-4 pt-4"><button type="button" className={visitButton} onClick={() => setIsFactoriesOpen(true)}>Factories</button></div>}
        <FoodServiceOutbox key={`food:${currentUser.agencyId}:${currentUser.id}`} userId={currentUser.id} agencyId={currentUser.agencyId} />
        <VisitOutbox key={`${currentUser.agencyId}:${currentUser.id}`} userId={currentUser.id} agencyId={currentUser.agencyId} />
        {(currentUser.role !== 'admin' || !adminHome || venues.length === 0 || noVenueInScope) && <div className="px-4 pt-4"><button type="button" className={visitButton} onClick={() => setIsFactoryVisitOpen(true)}>Factory visit</button></div>}
      </div>}
        
        {/* QA2 #8: a non-admin with no venue (e.g. their venue was deleted) never
            sees the admin setup screen below; one plain message instead. */}
        {(venues.length === 0 || noVenueInScope) && !isKiosk && noVenueMessage(currentUser) ? (venueListLoading ? (
          // NOVENUE: the venue list for this scope is not here yet (loading, or a
          // failed load being tried again): never the no-venue line meanwhile.
          <div data-venue-loading role="status" className="my-10 p-8 sm:p-10 rounded-3xl bg-surface border border-line tactile-2 text-center max-w-md mx-auto animate-fade-in">
            <p className="text-base text-ink-soft">{venuesLoadFailed ? VENUE_LOAD_FAILED_TEXT : VENUE_LOADING_TEXT}</p>
            {venuesLoadFailed && (
              <button
                type="button"
                onClick={handleLogout}
                className="pressable mt-6 min-h-11 px-6 rounded-xl bg-surface border border-line-control text-ink font-semibold text-sm hover:bg-sunken focus:outline-none focus:ring-2 focus:ring-gold"
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <div data-no-venue-notice role="status" className="my-10 p-8 sm:p-10 rounded-3xl bg-surface border border-line tactile-2 text-center max-w-md mx-auto animate-fade-in">
            <div className="w-14 h-14 rounded-2xl bg-sunken text-ink-soft mx-auto flex items-center justify-center mb-4 border border-line">
              <Building2 className="w-7 h-7" />
            </div>
            {/* 12a-c (M2): a person with no venue right now (no main venue, no tick) gets a calm line, not "contact your agency". */}
            {noVenueMessage(currentUser) === NO_VENUE_TEXT ? (
              <>
                <h3 className="text-lg font-bold text-ink">{END_DATE_TEXT.noVenueTitle}</h3>
                <p data-no-venue-body className="text-base text-ink-soft mt-2">{END_DATE_TEXT.noVenueBody}</p>
              </>
            ) : (
              <h3 className="text-lg font-bold text-ink">{noVenueMessage(currentUser)}</h3>
            )}
            {currentUser?.agencyName && (
              <p className="text-sm text-ink-soft mt-2">{currentUser.agencyName}</p>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="pressable mt-6 min-h-11 px-6 rounded-xl bg-surface border border-line-control text-ink font-semibold text-sm hover:bg-sunken focus:outline-none focus:ring-2 focus:ring-gold"
            >
              Sign out
            </button>
          </div>
        )
        ) : venues.length === 0 && isKiosk ? (
          // Never the admin setup screen on a kiosk (Don, Oct 26): one plain line; End shift sits bottom-left.
          <div data-kiosk-no-venue role="status" className="my-10 p-8 sm:p-10 rounded-3xl bg-surface border border-line tactile-2 text-center max-w-md mx-auto animate-fade-in">
            <div className="w-14 h-14 rounded-2xl bg-sunken text-ink-soft mx-auto flex items-center justify-center mb-4 border border-line">
              <Building2 className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-ink">This tablet has no venue right now.</h3>
            <p className="text-base text-ink-soft mt-2">Ask an admin to pair it again.</p>
          </div>
        ) : venues.length === 0 ? (
          <div className="my-10 p-8 sm:p-10 rounded-3xl bg-surface border border-gold/40 tactile-3 text-center max-w-2xl mx-auto animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-gold-wash text-gold-deep mx-auto flex items-center justify-center mb-4 ring-8 ring-gold/15 border border-gold/30">
              <Building2 className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-wash text-gold-ink text-[11px] font-bold uppercase tracking-wider mb-2 border border-gold/30">
              <ShieldCheck className="w-3.5 h-3.5 text-gold-deep" />
              <span>{currentUser?.agencyShortCode || 'HKC'} Kashrut Portal</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-ink">
              {currentUser?.agencyName || 'Hartford Kashrut Commission (HKC)'}
            </h3>
            <p className="text-xs sm:text-sm text-ink-soft mt-2 max-w-md mx-auto leading-relaxed">
              Your platform is a clean slate ready for production. Add your first certified restaurant, bakery, meat market, or catering facility to start managing real checklists, temperature logs, and mashgichim shifts.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsCreateVenueOpen(true)}
                className="pressable w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-b from-gold to-gold-deep hover:brightness-105 text-white font-bold text-xs sm:text-sm tactile-2 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Establish First Kosher Venue</span>
              </button>

              <button
                type="button"
                onClick={handleRestoreDemo}
                className="pressable w-full sm:w-auto px-5 py-2.5 rounded-xl bg-sunken hover:border-line-strong text-ink-soft font-semibold text-xs sm:text-sm border border-line tactile-1 transition flex items-center justify-center gap-2 cursor-pointer"
                title="Restore example venues, mashgichim, and tasks to explore features"
              >
                <Sparkles className="w-4 h-4 text-gold-deep" />
                <span>Load Example Templates</span>
              </button>
            </div>
          </div>
        ) : !isKiosk && currentUser.role === 'admin' && adminHome ? (
          <AgencyDashboard
            overdueCard={overdueCard}
            logo={currentUser.role === 'admin' && isLogoFeatureOn(currentUser) ? {
              agencyName: currentUser.agencyName || '', agencyShortCode: currentUser.agencyShortCode || '',
              logoSrc: agencyLogoSrc, onOpen: () => setIsAgencyLogoOpen(true),
            } : undefined}
            settings={{ onOpen: () => setIsAgencySettingsOpen(true) }}
            reloadKey={adminHomeReloadKey}
            onSelectVenue={(id) => { setAdminHome(false); handleSelectVenue(id); }}
            onOpenFactories={currentUser?.role === 'admin' ? () => setIsFactoriesOpen(true) : undefined}
            onOpenFactoryVisit={() => setIsFactoryVisitOpen(true)}
            onOpenEvents={() => setIsAgencyEventsOpen(true)}
          />
        ) : (
          <>
          {/* Don 2026-10-22: the venue's own things sit on the venue's screen, not in the top menu. */}
          {/* 12a-c: the person's own end date at this venue ("You're at Hill Deli until the end of Sunday."). */}
          {!isKiosk && currentUser.role !== 'admin' && currentVenue && (() => {
            const until = currentUser.myVenueUntil?.[currentVenue.id];
            if (!until || currentVenue.id === currentUser.venueId) return null;
            const zone = zoneForVenue(currentVenue, currentUser.agencyTimeZone);
            const day = lastDayOf(until, zone);
            const words = day ? dayWords(day, ymdIn(serverNowMs(), zone)) : null;
            if (!words) return null;
            return (
              <p data-self-until role="note" className="mb-3 max-sm:order-first px-3 py-2 rounded-xl bg-sunken border border-line text-sm text-ink">
                {END_DATE_TEXT.selfUntil(currentVenue.name, words.long)}
              </p>
            );
          })()}
          {!isKiosk && (
          <div className="mb-3 max-sm:order-first">
          <VenueTabs
            currentUser={currentUser}
            active={isEventsModalOpen ? 'events' : isFactoryAuditOpen ? 'factory' : isTeamModalOpen ? 'team' : isHistoryModalOpen ? 'history' : 'board'}
            eventsCount={events.length}
            onBoard={() => { setIsEventsModalOpen(false); setIsFactoryAuditOpen(false); setIsTeamModalOpen(false); setIsHistoryModalOpen(false); }}
            onOpen={(tab) => {
              if (tab === 'events') setIsEventsModalOpen(true);
              else if (tab === 'factory') setIsFactoryAuditOpen(true);
              else if (tab === 'team') setIsTeamModalOpen(true);
              else setIsHistoryModalOpen(true);
            }}
            onNewAssignment={handleOpenCreateTask}
            onResetBoard={handleResetDailyBoard}
          />
          </div>
          )}
            {/* Live Progress Header / Owner Audit Banner (the kiosk shows its own progress ring) */}
            {isKiosk ? null : isVenueOwnerLike(currentUser) ? (
              <OwnerAuditBanner
                totalTasks={totalTasks}
                completedTasks={completedTasks}
                completionRate={completionRate}
                activeFilter={activeTabFilter}
                onSelectFilter={(f: any) => setActiveTabFilter(f)}
                onOpenHistoryModal={() => setIsHistoryModalOpen(true)}
                ownerName={currentUser.name}
                isManager={currentUser.role === 'manager'}
              />
            ) : (
              <StatsProgressBar
                totalTasks={totalTasks}
                completedTasks={completedTasks}
                completionRate={completionRate}
                myTotal={myTotal}
                myCompleted={myCompleted}
                activeFilter={activeTabFilter}
                onSelectFilter={(f: any) => setActiveTabFilter(f)}
                agencyName={currentUser?.agencyName || 'Hartford Kashrut Commission'}
                venueName={currentVenue?.name}
                venueCategory={currentVenue?.category}
                agencyShortCode={currentUser?.agencyShortCode}
                agencyLogoSrc={agencyLogoSrc}
                venueCertificationDetail={currentVenue?.certificationDetail}
                venueCertification={currentVenue?.certification}
                timeZone={currentVenueTimeZone}
                isRealtimeConnected={isRealtimeConnected}
                activeWorkersCount={activeWorkersCount}
                isAdmin={currentUser?.role === 'admin'}
                onDeleteVenue={deleteVenueAction}
              />
            )}

        {/* Factory & Airtable Ingredients Audit Quick Banner (Shown for Industrial Plant facilities) */}
        {SHOW_FACTORY_AUDIT && !isKiosk && (currentVenue?.category?.toLowerCase().includes('industrial') || currentVenue?.category?.toLowerCase().includes('plant') || currentVenue?.category?.toLowerCase().includes('factory')) && (
          <div className={`${!isKiosk && !isVenueOwnerLike(currentUser) ? 'max-sm:order-1' : ''} mb-4 px-4 py-3 rounded-[20px] bg-gold-wash border border-gold/30 tactile-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-gold to-gold-deep text-white flex items-center justify-center tactile-2 shrink-0">
                <Factory className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gold-ink">
                    Industrial Facility: Approved Ingredients & Floor Audit Active
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold uppercase bg-gold/15 text-gold-deep border border-gold/30">
                    Airtable
                  </span>
                </div>
                <p className="text-[11px] text-ink-soft mt-0.5">
                  Mashgichim must cross-check factory floor bulk bags and drums against agency-approved raw materials and file inspection logs.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setIsFactoryAuditOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-gold to-gold-deep hover:brightness-105 active:scale-[.98] text-white text-xs font-bold tactile-2 transition cursor-pointer"
              >
                <span>Launch Ingredients Audit</span>
              </button>
            </div>
          </div>
        )}

        {/* Compact Kosher Events Alert (Only shown when active events exist) */}
        {!isKiosk && events.length > 0 && (
          <div className={`${!isKiosk && !isVenueOwnerLike(currentUser) ? 'max-sm:order-2' : ''} mb-4 px-4 py-2.5 rounded-2xl bg-gold-wash border border-gold/40 tactile-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-fade-in`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-gold/15 text-gold-deep shrink-0 border border-gold/30">
                <Calendar className="w-4 h-4" />
              </div>
              <span className="text-xs text-gold-ink font-semibold truncate">
                <strong>{events.length} active kosher event {events.length === 1 ? 'schedule' : 'schedules'}</strong> registered for this facility.
              </span>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setIsEventsModalOpen(true)}
                className="pressable px-3 py-1 rounded-xl bg-surface hover:border-gold text-gold-ink border border-gold/40 text-xs font-bold transition cursor-pointer tactile-1"
              >
                View Events ({events.length})
              </button>
            </div>
          </div>
        )}

        {isKiosk ? (
          <KioskTaskPanel
            roster={knownUsers}
            shiftsById={shiftsById}
            tasks={sortedTasks}
            currentUser={currentUser}
            venueName={currentVenue?.name}
            timeZone={currentVenueTimeZone}
            activeFilter={activeTabFilter}
            onSelectFilter={setActiveTabFilter}
            totalTasks={totalTasks}
            completedTasks={completedTasks}
            myTotal={myTotal}
            myCompleted={myCompleted}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategories={selectedCategories}
            onCategoryChange={changeCategory}
            categories={categories}
            categoryCounts={categoryCounts}
            filterSummary={showingFilters}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearAllFilters}
            view={kioskView}
            onViewChange={setKioskView}
            onUpdateStatus={handleUpdateStatus}
            onUpdateNotes={handleUpdateNotes}
            onChecklistUpdated={(updated, version) => setTasks((prev, versions) => applyChecklistResponse(prev, updated, version, versions), version)}
            onCheckIn={handleCheckIn}
            onRemoveCheckIn={handleRemoveCheckIn}
            onEditTask={(task) => {
              if (!canUserAssignTasks(currentUser)) {
                showToast('You do not have permission to edit task definitions.');
                return;
              }
              openTaskEditor(task);
            }}
            onDeleteTask={handleDeleteTask}
            onOpenTaskModal={handleOpenCreateTask}
            isAdmin={canUserAssignTasks(currentUser)}
            onDeleteVenue={deleteVenueAction}
            onEndShift={handleLogout}
            updatesBell={<UpdatesBell count={updates.bellCount} onClick={() => updates.setSheetOpen(true)} />}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode(!darkMode)}
            isRealtimeConnected={isRealtimeConnected}
          >
            {kioskView === 'table' ? taskTableView : kioskView === 'cards' ? taskCardView : null}
          </KioskTaskPanel>
        ) : (
          <>
          {/* Search, Categories, Layout Switcher & New Assignment Button */}
          <TaskFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategories={selectedCategories}
            onCategoryChange={changeCategory}
            categories={categories}
            categoryCounts={categoryCounts}
            taskCount={shiftCategoryTasks.length}
            dayView={dayView}
            onDayViewChange={setDayView}
            viewMode={viewMode}
            onViewModeChange={changeViewMode}
            onOpenTaskModal={handleOpenCreateTask}
            isAdmin={canUserAssignTasks(currentUser)}
          />

            {canUserAssignTasks(currentUser) && shiftFilterOptions.length > 0 && (
              <div className="relative mb-4">
              <div ref={setShiftRow} className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Filter by shift">
                {[{ id: '', name: 'All shifts' }, ...shiftFilterOptions,
                  ...(hasNoShift ? [{ id: NO_SHIFT_FILTER, name: 'No shift' }] : [])].map((shift) => (
                  <button
                    key={shift.id}
                    type="button"
                    onClick={() => changeShift(shift.id)}
                    aria-pressed={selectedShift === shift.id}
                    className={`pressable min-h-11 min-w-11 shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${filterChipClass(selectedShift === shift.id)}`}
                  >
                    <FilterCheck on={selectedShift === shift.id} />{shift.name}
                  </button>
                ))}
              </div>
              {moreShiftsRight && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-paper to-transparent" />}
              </div>
            )}
            {showingFilters}
            {/* Dynamic View Mode: Excel-like Table View vs Responsive Card View */}
            {viewMode === 'table' ? taskTableView : taskCardView}
          </>
        )}
          </>
        )}
      </main>

      {currentUser && !isKiosk && (
        <PhoneNav
          user={currentUser}
          hasVenues={venues.length > 0 && !noVenueInScope}
          onOpenTaskModal={leaveHomeThen(handleOpenCreateTask)}
          onOpenShiftNote={leaveHomeThen(() => updates.setSheetOpen(true, 'notes'))}
          onOpenVenues={() => setIsVenuesDirectoryOpen(true)}
          onOpenTeam={() => setIsTeamModalOpen(true)}
          onOpenEvents={() => setIsEventsModalOpen(true)}
          onOpenHistory={leaveHomeThen(() => setIsHistoryModalOpen(true))}
        />
      )}

      {/* Footer (D3c: not on a signed-in kiosk) */}
      {!isKiosk && (
      <footer className="mt-auto border-t border-line py-4 px-6 text-center text-xs text-ink-faint">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Shutfey Operations & Audit Engine</span>
          <div className="flex items-center gap-3">
            {currentUser?.role === 'admin' && (
              <>
                <button onClick={() => setIsVenuesDirectoryOpen(true)} className="hover:underline text-gold-deep">
                  Venues Hub ({venues.length})
                </button>
                <span>•</span>
                <button onClick={() => setIsTeamModalOpen(true)} className="hover:underline text-gold-deep">
                  Team Roster ({knownUsers.length})
                </button>
                <span>•</span>
              </>
            )}
            <button onClick={() => setIsHistoryModalOpen(true)} className="hover:underline text-ink-soft">
              Shift History Archives
            </button>
          </div>
        </div>
      </footer>
      )}

      {/* Modals */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskToEdit(null);
          setTaskEditorVenueId(null);
        }}
        onSave={handleSaveTask}
        onSaveMany={handleSaveManyTasks}
        agencyId={currentUser?.agencyId}
        taskToEdit={taskToEdit}
        venueId={taskToEdit?.venueId || taskEditorVenueId || currentVenue?.id || ''}
        venueName={venues.find((v) => v.id === (taskToEdit?.venueId || taskEditorVenueId || currentVenue?.id))?.name}
        onShiftCreated={(shift, deleted) => setShiftsByVenue((prev) => ({ ...prev, [shift.venueId]: [...(prev[shift.venueId] || []).filter((s) => s.id !== shift.id), deleted ? { id: shift.id, venueId: shift.venueId, agencyId: shift.agencyId, deleted: true } as unknown as Shift : shift] }))}
        tasks={tasks}
        knownWorkers={knownUsers}
        shifts={shiftsByVenue[taskToEdit?.venueId || taskEditorVenueId || currentVenue?.id || ''] || []}
        currentUserEmail={currentUser?.email}
        timeZone={
          taskToEdit?.venueId
            ? venueTimeZone(venues.find((v) => v.id === taskToEdit.venueId) || currentVenue, currentUser)
            : currentVenueTimeZone
        }
      />

      <HistoryLogModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        historyLogs={historyLogs}
      />

      {!isKiosk && currentUser && (
        <PasskeysModal
          isOpen={isPasskeysOpen}
          userId={currentUser.id}
          onClose={() => setIsPasskeysOpen(false)}
          onChanged={(l) => setPasskeyMenu(l.canAdd || l.passkeys.length > 0)}
          onToast={showToast}
        />
      )}
      {!isKiosk && currentUser && (
        <TabletSignInSheet
          open={tabletSheet !== null}
          startOn={tabletSheet || 'scan'}
          onClose={() => setTabletSheet(null)}
          onScanned={(code) => {
            savePendingKqr(code);
            try { window.history.replaceState(null, '', '/k'); } catch { /* ignore */ }
            setTabletSheet(null);
            setKqrCode(code);
            setKqrPage(true);
          }}
        />
      )}
      {pushPrompt && (
        <PushPrompt
          kind={pushPrompt}
          busy={pushBusy}
          failed={pushFailedFor === pushUserId}
          onTurnOn={() => void turnOnPush()}
          onDismiss={() => { dismissPushPromptForThisOpen(pushUserId); setPushDismissedFor(pushUserId); }}
        />
      )}

      {!isKiosk && passkeyOfferFor && currentUser?.id === passkeyOfferFor && (
        <PasskeyOffer userId={passkeyOfferFor} onClose={() => setPasskeyOfferFor(null)} onAdded={() => setPasskeyMenu(true)} />
      )}

      {!isKiosk && !passkeyOfferFor && !passkeyOfferPending && passkeyCheckFor === currentUser?.id && !kqrPage && !tabletSheet && installEnv && installCardOpenFor === currentUser?.id && (
        <InstallCard key={currentUser?.id} env={installEnv} install={pwaInstall.install} onClose={() => setFreshInstallFor(null)} />
      )}

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        currentUser={currentUser}
        onSuccessToast={(msg) => showToast(msg)}
      />

      {kioskGuideModals}
      <KioskDevicesModal
        isOpen={isKioskDevicesOpen}
        onClose={() => setIsKioskDevicesOpen(false)}
        onOpenSetupGuide={() => {
          setIsKioskDevicesOpen(false);
          openKioskSetupGuide();
        }}
        onOpenLockGuide={() => {
          setIsKioskDevicesOpen(false);
          openKioskLockGuide();
        }}
        currentUser={currentUser}
        venues={venues}
      />

      <TeamModal
        shifts={shiftsByVenue[currentVenue?.id || ''] || []}
        timeZone={currentVenueTimeZone}
        onShiftChange={(shift, deleted) => {
          setShiftsByVenue((prev) => ({ ...prev, [shift.venueId]: [...(prev[shift.venueId] || []).filter((s) => s.id !== shift.id), deleted ? { id: shift.id, venueId: shift.venueId, agencyId: shift.agencyId, deleted: true } as unknown as Shift : shift] }));
          if (deleted) setTasks((prev) => prev.map((t) => {
            if (t.shiftId !== shift.id) return t;
            const { shiftTime: _ownTime, ...detached } = taskWithShiftTimes(t, new Map([[shift.id, shift]]));
            return { ...detached, shiftId: null };
          }));
        }}
        isOpen={isTeamModalOpen && sheetAllowed(currentUser, 'team')}
        onClose={() => setIsTeamModalOpen(false)}
        users={knownUsers}
        venues={venues}
        tasks={tasks}
        currentUser={currentUser}
        currentVenue={currentVenue}
        onAddUser={handleAddUser}
        agencyName={currentUser.agencyName}
        onUpdateUser={handleUpdateUser}
        onDeleteUser={handleDeleteUser}
      />

      {isVenueOwnerLike(currentUser) && !isKiosk && (
        <PoolModal isOpen={isPoolOpen} onClose={() => setIsPoolOpen(false)} currentUser={currentUser} venues={venues} refreshKey={knownUsers} />
      )}

      {ownerMayAddManager(currentUser) && !isKiosk && (
        <OwnerTeamSheet
          isOpen={isOwnerTeamOpen}
          onClose={() => setIsOwnerTeamOpen(false)}
          currentUser={currentUser}
          roster={knownUsers}
          venueName={venues.find((v) => v.id === currentUser.venueId)?.name}
          onAddMember={handleAddUser}
          onSetRole={(userId, role) => handleUpdateUser(userId, { role })}
        />
      )}

      <MergeAccountsSheet
        isOpen={isMergeAccountsOpen && !isKiosk}
        onClose={() => setIsMergeAccountsOpen(false)}
        signedInEmail={currentUser.email}
        onMerged={(token, user, list) => {
          // The answer signs this device in as the main account (same as #127 keeps
          // the change-password token); every agency now shows in Switch agency.
          setSessionToken(token);
          setMemberships(list);
          handleLoginSuccess(user);
        }}
        onSignInAgain={() => { setIsMergeAccountsOpen(false); handleLogout(); }}
      />

      <AgencySwitcherSheet
        isOpen={isAgencySwitcherOpen && memberships.length > 1}
        onClose={() => setIsAgencySwitcherOpen(false)}
        memberships={memberships}
        currentMembershipId={currentUser.id}
        onActivated={(token, user) => { setSessionToken(token); handleLoginSuccess(user); }}
      />

      <VenueSwitcherSheet
        isOpen={isVenueSwitcherOpen && currentUser.role !== 'admin' && eligibleVenues.length >= 2}
        onClose={() => setIsVenueSwitcherOpen(false)}
        venues={eligibleVenues}
        currentVenueId={currentVenue?.id || null}
        homeVenueId={currentUser.venueId}
        onSelectVenue={handleSelectVenue}
      />

      <CreateVenueModal
        isOpen={isCreateVenueOpen}
        onClose={() => setIsCreateVenueOpen(false)}
        onVenueCreated={handleVenueCreated}
        adminEmail={currentUser.email}
        agencyName={currentUser.agencyName}
        agencySeal={currentUser.agencySeal}
        agencyTimeZone={currentUser.agencyTimeZone}
      />

      {!isKiosk && currentUser.role === 'admin' && <React.Fragment key={`settings:${currentUser.agencyId}:${currentUser.id}`}>
        <AgencySettingsSheet
          certificateContext={currentUser.agencyId ? {
            agencyId: currentUser.agencyId,
            shortCode: currentUser.agencyShortCode || '',
            venues: venueListLoading || venuesLoadFailed ? [] : venues,
          } : undefined}
          isOpen={isAgencySettingsOpen} onClose={() => setIsAgencySettingsOpen(false)}
          onSaved={(a) => setCurrentUser((prev) => prev ? { ...prev, agencyName: a.name || prev.agencyName, agencyTimeZone: isValidTimeZone(a.timeZone) ? a.timeZone : undefined } : prev)}
        />
      </React.Fragment>}
      {!isKiosk && currentUser.role === 'admin' && isLogoFeatureOn(currentUser) && <AgencyLogoSheet
        isOpen={isAgencyLogoOpen} onClose={() => setIsAgencyLogoOpen(false)}
        agencyName={currentUser.agencyName || ''} agencyShortCode={currentUser.agencyShortCode || ''}
        currentLogoSrc={agencyLogoSrc} onLogoChanged={(rev) => setCurrentUser((prev) => prev ? { ...prev, agencyLogoRev: rev } : prev)}
      />}
      <VenuesDirectoryModal
        agencyName={currentUser.agencyName}
        agencyShortCode={currentUser.agencyShortCode}
        agencyLogoSrc={agencyLogoSrc}
        isOpen={isVenuesDirectoryOpen && sheetAllowed(currentUser, 'venues')}
        onClose={() => setIsVenuesDirectoryOpen(false)}
        venues={venues}
        currentVenue={currentVenue}
        onSelectVenue={(id) => { setAdminHome(false); handleSelectVenue(id); }}
        onOpenCreateVenue={() => {
          setIsVenuesDirectoryOpen(false);
          setIsCreateVenueOpen(true);
        }}
        onDeleteVenue={handleDeleteVenue}
        isAdmin={currentUser.role === 'admin'}
        agencyTimeZone={currentUser.agencyTimeZone}
        onVenueUpdated={(v: Venue) => setVenues((prev) => prev.map((x) => (x.id === v.id ? v : x)))}
      />

      {/* Kosher Events & Banquets Hub Modal */}
      <EventsModal
        isOpen={isEventsModalOpen}
        onClose={() => setIsEventsModalOpen(false)}
        events={events}
        currentUser={currentUser}
        currentVenue={currentVenue}
        allVenues={venues}
        availableMashgichim={knownUsers}
        onOpenCreateEvent={() => {
          setIsEventsModalOpen(false);
          setIsCreateEventModalOpen(true);
        }}
        onToggleEventTask={handleToggleEventTask}
        onUpdateEvent={handleUpdateEvent}
        onDeleteEvent={handleDeleteEvent}
        onCopyEvent={(evt) => setCopySourceEvent(evt)}
        focusEventId={focusEventId}
        onEventTaskSaved={(saved) => {
          setEvents((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
          showToast('Task updated');
        }}
        onEventTaskSaveError={(message) => showToast(message)}
      />

      {/* Item 7: Copy event dialog */}
      <CopyEventDialog
        isOpen={!!copySourceEvent}
        event={copySourceEvent}
        venue={copySourceEvent ? venues.find((v) => v.id === copySourceEvent.venueId) || null : null}
        currentUser={currentUser}
        onClose={() => setCopySourceEvent(null)}
        onCopy={handleCopyEvent}
      />

      {/* Create / Notify Event Modal */}
      {!isKiosk && currentUser.agencyId && ['admin', 'coordinator', 'mashgiach'].includes(currentUser.role) && isFactoryVisitOpen && <FactoryVisitScreen key={`${currentUser.agencyId}:${currentUser.id}`} userId={currentUser.id} agencyId={currentUser.agencyId} timeZone={currentUser.agencyTimeZone || DEFAULT_TIME_ZONE} onClose={() => setIsFactoryVisitOpen(false)} />}
      {!isKiosk && currentUser.agencyId && ['admin', 'coordinator'].includes(currentUser.role) && isFoodServiceOpen && <FoodServiceScreen key={`food:${currentUser.agencyId}:${currentUser.id}`} role={currentUser.role} userId={currentUser.id} agencyId={currentUser.agencyId} timeZone={currentUser.agencyTimeZone || DEFAULT_TIME_ZONE} onClose={() => setIsFoodServiceOpen(false)} />}
      {!isKiosk && currentUser.agencyId && ['admin', 'coordinator', 'mashgiach'].includes(currentUser.role) && isFoodVisitOpen && <FoodServiceVisitScreen key={`food-visit:${currentUser.agencyId}:${currentUser.id}`} userId={currentUser.id} agencyId={currentUser.agencyId} timeZone={currentUser.agencyTimeZone || DEFAULT_TIME_ZONE} onClose={() => setIsFoodVisitOpen(false)} />}
      <FactoriesScreen role={currentUser.role} isOpen={!isKiosk && isFactoriesOpen && ['admin', 'coordinator'].includes(currentUser?.role)} onClose={() => setIsFactoriesOpen(false)} timeZone={currentUser?.agencyTimeZone || DEFAULT_TIME_ZONE} />
      <AgencyEventsScreen
        isOpen={isAgencyEventsOpen && currentUser?.role === 'admin'}
        onClose={() => setIsAgencyEventsOpen(false)}
        currentUser={currentUser}
        venues={venues}
        timeZone={currentVenueTimeZone}
        reloadKey={agencyEventsReload}
        onCreateForVenue={(venueId) => { setCreateEventVenueId(venueId); setIsCreateEventModalOpen(true); }}
      />

      <CreateEventModal
        isOpen={isCreateEventModalOpen}
        onClose={() => { setIsCreateEventModalOpen(false); setCreateEventVenueId(null); }}
        onEventCreated={handleEventCreated}
        currentUser={currentUser}
        currentVenue={(createEventVenueId && venues.find((v) => v.id === createEventVenueId)) || currentVenue}
        allVenues={venues}
        availableMashgichim={knownUsers}
      />

      {/* Factory & Airtable Ingredients Audit Hub Modal */}
      <FactoryAuditHubModal
        isOpen={isFactoryAuditOpen}
        onClose={() => setIsFactoryAuditOpen(false)}
        currentVenue={currentVenue}
        currentUser={currentUser}
        isAdmin={currentUser?.role === 'admin' || currentUser?.role === 'coordinator'}
      />

      {/* Reusable In-App Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModalConfig.onConfirm}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        confirmText={confirmModalConfig.confirmText}
        cancelText={confirmModalConfig.cancelText}
        variant={confirmModalConfig.variant}
        icon={confirmModalConfig.icon}
        isLoading={confirmModalConfig.isLoading}
      />
    </div>
  );
}
