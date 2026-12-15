import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  FocusTimerWidget,
  MemoWidget,
  SUBJECT_COLORS,
  StudyTimeWidget,
  SubjectStatsWidget,
  TodoWidget,
} from "./components/StudyWidgets";
import { CalendarView, type CalendarMemo } from "./components/CalendarView";
import { MiniCalendarWidget } from "./components/MiniCalendarWidget";
import {
  DecorationPanel,
  type SavedDecorationPreset,
} from "./components/DecorationPanel";
import {
  MusicPlayerWidget,
  type MusicPlatform,
} from "./components/MusicPlayerWidget";
import { WhiteNoisePanel } from "./components/WhiteNoisePanel";
import { AlarmPanel } from "./components/AlarmPanel";
import { AccountPanel } from "./components/AccountPanel";
import { PlacedItemsLayer } from "./components/PlacedItemsLayer";
import type { StickerMakerResult } from "./components/StickerMaker";
import { useAlarms } from "./hooks/useAlarms";
import { useWhiteNoise } from "./hooks/useWhiteNoise";
import type { Alarm, AlarmSound } from "./hooks/useAlarms";
import { RecordsView } from "./components/RecordsView";
import {
  DiaryView,
  type DiaryDecoration,
  type DiaryEntry,
} from "./components/DiaryView";
import { FocusModeOverlay, FocusModeSetup } from "./components/FocusMode";
import {
  SettingsPanel,
  type LayoutPreset,
  type PlannerWidgets,
  type ThemeColors,
  type WidgetKey,
} from "./components/SettingsPanel";
import { BackgroundPhotoLayer } from "./components/BackgroundPhotoLayer";
import type {
  ActiveSession,
  PlacedItem,
  Sticker,
  StudySession,
  TimerMode,
  Todo,
} from "./types";
import { DEFAULT_STICKERS } from "./data/defaultStickers";
import { PRETENDARD_FONT_FAMILY } from "./constants";
import { readBrowserState, writeBrowserState } from "./utils/browserPersistence";

type MainView = "planner" | "calendar" | "records" | "diary";
type WidgetId =
  | "studyTime"
  | "focusSession"
  | "subjectStats"
  | "todo"
  | "calendar"
  | "memo"
  | "music"
  | "room";

type WidgetLayout = {
  id: WidgetId;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  baseW: number;
  baseH: number;
  visible: boolean;
  minimized: boolean;
  hero: boolean;
  zIndex: number;
};

type WidgetLayoutStateAction =
  | Record<WidgetId, WidgetLayout>
  | ((previous: Record<WidgetId, WidgetLayout>) => Record<WidgetId, WidgetLayout>);

type MobileNavGroup = "decorate" | "tools";

type WidgetPointerAction = {
  mode: "drag" | "resize";
  id: WidgetId;
  startX: number;
  startY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  direction: string;
};

type BackupData = {
  studioTitle: string;
  goalMinutes: number;
  sessions: StudySession[];
  subjects: string[];
  subjectColors?: Record<string, string>;
  activeSubject: string;
  todosByDate: Record<string, Todo[]>;
  memo: string;
  musicPlatform: MusicPlatform;
  youtubeId: string;
  spotifyPath: string;
  selectedDate: string;
  calendarMonth: string;
  calendarMemosByDate: Record<string, CalendarMemo[]>;
  diaryEntries: Record<string, DiaryEntry>;
  userStickers: Sticker[];
  placedItems?: PlacedItem[];
  savedDecorations: SavedDecorationPreset[];
  activeSession: ActiveSession | null;
  mode: TimerMode;
  timerMinutes: number;
  pomodoroCycles: number;
  themeId: string;
  themeColors: ThemeColors;
  customBgColors?: string[];
  customAccentColors?: string[];
  directBaseColor?: boolean;
  backgroundImageDataUrl?: string;
  backgroundZoom?: number;
  backgroundPositionX?: number;
  backgroundPositionY?: number;
  backgroundBrightness?: number;
  backgroundLocked?: boolean;
  fontScale: number;
  cardTransparency: number;
  cardRadius: number;
  fontFamily: string;
  plannerWidgets: PlannerWidgets;
  widgets: Record<WidgetId, WidgetLayout>;
  mobileWidgets?: Record<WidgetId, WidgetLayout>;
  sidebarCollapsed: boolean;
  titleScale?: number;
  alarms: Alarm[];
  alarmSound: AlarmSound;
  whiteNoiseVolume?: number;
};

type AppBackup = {
  format: "de-log-react-backup";
  version: 1;
  createdAt: string;
  data: BackupData;
};

const PLACED_ITEM_MIN_Z_INDEX = 25;

function nextPlannerZIndex(
  items: PlacedItem[],
  widgets: Record<WidgetId, WidgetLayout>,
) {
  const topItemZIndex = items.reduce(
    (highest, item) => Math.max(highest, item.zIndex),
    PLACED_ITEM_MIN_Z_INDEX - 1,
  );
  const topWidgetZIndex = Object.values(widgets).reduce(
    (highest, widget) => Math.max(highest, widget.zIndex),
    0,
  );
  return Math.max(topItemZIndex, topWidgetZIndex) + 1;
}

function normalizePlacedItems(items: PlacedItem[] | undefined): PlacedItem[] {
  return (items ?? [])
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        a.item.zIndex - b.item.zIndex || a.index - b.index,
    )
    .map(({ item }, index) => ({
      ...item,
      opacity:
        typeof item.opacity === "number"
          ? Math.min(1, Math.max(0, item.opacity))
          : 1,
      zIndex: PLACED_ITEM_MIN_Z_INDEX + index,
      locked: true,
    }));
}

function createPlacedItemId() {
  const randomId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `pl-${randomId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isTodoRecord(value: unknown): value is Record<string, Todo[]> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (items) =>
        Array.isArray(items) &&
        items.every(
          (item) =>
            isRecord(item) &&
            typeof item.id === "string" &&
            typeof item.text === "string" &&
            typeof item.done === "boolean",
        ),
    )
  );
}

function isCalendarMemoRecord(
  value: unknown,
): value is Record<string, CalendarMemo[]> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (items) =>
        Array.isArray(items) &&
        items.every(
          (item) =>
            isRecord(item) &&
            typeof item.id === "string" &&
            typeof item.text === "string" &&
            (!("color" in item) || typeof item.color === "string") &&
            (!("highlight" in item) || typeof item.highlight === "string") &&
            (!("startDate" in item) || typeof item.startDate === "string") &&
            (!("endDate" in item) || typeof item.endDate === "string") &&
            (!("date" in item) || typeof item.date === "string") &&
            (!("completed" in item) || typeof item.completed === "boolean") &&
            (!("periodEnabled" in item) ||
              typeof item.periodEnabled === "boolean") &&
            (!("accentColor" in item) || typeof item.accentColor === "string"),
        ),
    )
  );
}

function normalizeCalendarMemoRecord(
  value: Record<string, CalendarMemo[]>,
): Record<string, CalendarMemo[]> {
  return Object.fromEntries(
    Object.entries(value).map(([date, items]) => [
      date,
      items.map((item) => ({
        ...item,
        startDate: item.startDate ?? item.date ?? date,
        endDate: item.endDate ?? item.date ?? date,
        completed: item.completed ?? false,
        periodEnabled: item.periodEnabled ?? false,
        color:
          item.color && item.color !== "#111318"
            ? item.color
            : item.highlight && item.highlight !== "transparent"
              ? item.highlight
              : "#FFE4E6",
        accentColor: item.accentColor ?? "#F43F5E",
      })),
    ]),
  );
}

function isDiaryRecord(value: unknown): value is Record<string, DiaryEntry> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.title === "string" &&
        typeof entry.content === "string" &&
        (entry.decos === undefined ||
          (Array.isArray(entry.decos) &&
            entry.decos.every(
              (deco) =>
                isRecord(deco) &&
                typeof deco.id === "string" &&
                typeof deco.src === "string" &&
                typeof deco.isSticker === "boolean" &&
                typeof deco.x === "number" &&
                typeof deco.y === "number" &&
                typeof deco.w === "number" &&
                typeof deco.h === "number",
            ))) &&
        (entry.updatedAt === undefined || typeof entry.updatedAt === "number"),
    )
  );
}

function isStickerArray(value: unknown): value is Sticker[] {
  return (
    Array.isArray(value) &&
    value.every(
      (sticker) =>
        isRecord(sticker) &&
        typeof sticker.id === "string" &&
        typeof sticker.name === "string" &&
        typeof sticker.src === "string",
    )
  );
}

function isPlacedItemArray(value: unknown): value is PlacedItem[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.src === "string" &&
        typeof item.isSticker === "boolean" &&
        (item.host === "board" || item.host === "sidebar") &&
        typeof item.x === "number" &&
        typeof item.y === "number" &&
        typeof item.w === "number" &&
        typeof item.h === "number" &&
        typeof item.rotate === "number" &&
        (item.opacity === undefined ||
          (typeof item.opacity === "number" &&
            Number.isFinite(item.opacity) &&
            item.opacity >= 0 &&
            item.opacity <= 1)) &&
        typeof item.zIndex === "number" &&
        typeof item.locked === "boolean" &&
        (item.cutoutMask === undefined ||
          item.cutoutMask === null ||
          typeof item.cutoutMask === "string")
    )
  );
}

function isThemeColors(value: unknown): value is ThemeColors {
  return (
    isRecord(value) &&
    typeof value.background === "string" &&
    typeof value.accent === "string" &&
    typeof value.card === "string" &&
    typeof value.text === "string" &&
    (!("subText" in value) || typeof value.subText === "string")
  );
}

function isSavedDecorationArray(
  value: unknown,
): value is SavedDecorationPreset[] {
  return (
    Array.isArray(value) &&
    value.every(
      (preset) =>
        isRecord(preset) &&
        typeof preset.id === "string" &&
        typeof preset.name === "string" &&
        typeof preset.themeId === "string" &&
        isThemeColors(preset.colors) &&
        typeof preset.fontScale === "number" &&
        typeof preset.fontFamily === "string" &&
        typeof preset.cardTransparency === "number" &&
        typeof preset.cardRadius === "number" &&
        (!("placedItems" in preset) || isPlacedItemArray(preset.placedItems)) &&
        (!("backgroundImageDataUrl" in preset) ||
          typeof preset.backgroundImageDataUrl === "string") &&
        (!("backgroundZoom" in preset) || typeof preset.backgroundZoom === "number") &&
        (!("backgroundPositionX" in preset) ||
          typeof preset.backgroundPositionX === "number") &&
        (!("backgroundPositionY" in preset) ||
          typeof preset.backgroundPositionY === "number") &&
        (!("backgroundBrightness" in preset) ||
          typeof preset.backgroundBrightness === "number") &&
        (!("backgroundLocked" in preset) || typeof preset.backgroundLocked === "boolean") &&
        (!("directBaseColor" in preset) || typeof preset.directBaseColor === "boolean"),
    )
  );
}

function isStudySessionArray(value: unknown): value is StudySession[] {
  return (
    Array.isArray(value) &&
    value.every(
      (session) =>
        isRecord(session) &&
        typeof session.id === "string" &&
        typeof session.subject === "string" &&
        typeof session.date === "string" &&
        typeof session.seconds === "number" &&
        typeof session.startAt === "number" &&
        typeof session.endAt === "number",
    )
  );
}

function isSubjectColorRecord(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color),
    )
  );
}

function isActiveSession(value: unknown): value is ActiveSession {
  return (
    isRecord(value) &&
    typeof value.startedAt === "number" &&
    typeof value.subject === "string" &&
    (value.mode === "stopwatch" || value.mode === "timer" || value.mode === "pomodoro") &&
    (value.phase === "focus" || value.phase === "break") &&
    typeof value.durationSeconds === "number" &&
    (value.accumulatedSeconds === undefined ||
      (typeof value.accumulatedSeconds === "number" &&
        Number.isFinite(value.accumulatedSeconds) &&
        value.accumulatedSeconds >= 0)) &&
    (value.pausedAt === undefined ||
      (typeof value.pausedAt === "number" && Number.isFinite(value.pausedAt)))
  );
}

function isAlarmArray(value: unknown): value is Alarm[] {
  return (
    Array.isArray(value) &&
    value.every(
      (alarm) =>
        isRecord(alarm) &&
        typeof alarm.id === "string" &&
        typeof alarm.time === "string" &&
        (alarm.repeat === "once" || alarm.repeat === "daily") &&
        typeof alarm.label === "string" &&
        typeof alarm.enabled === "boolean",
    )
  );
}

function isPlannerWidgets(value: unknown): value is PlannerWidgets {
  const keys: WidgetKey[] = [
    "studyTime",
    "focusSession",
    "subjectStats",
    "todo",
    "calendar",
    "memo",
    "music",
  ];
  return isRecord(value) && keys.every((key) => typeof value[key] === "boolean");
}

function isWidgetLayouts(
  value: unknown,
): value is Record<WidgetId, WidgetLayout> {
  const ids: WidgetId[] = [
    "studyTime",
    "focusSession",
    "subjectStats",
    "todo",
    "calendar",
    "memo",
    "music",
    "room",
  ];
  return (
    isRecord(value) &&
    ids.every((id) => {
      const widget = value[id];
      return (
        isRecord(widget) &&
        widget.id === id &&
        typeof widget.title === "string" &&
        ["x", "y", "w", "h", "baseW", "baseH", "zIndex"].every(
          (key) => typeof widget[key] === "number",
        ) &&
        typeof widget.visible === "boolean" &&
        typeof widget.minimized === "boolean" &&
        typeof widget.hero === "boolean"
      );
    })
  );
}

function isAppBackup(value: unknown): value is AppBackup {
  if (
    !isRecord(value) ||
    value.format !== "de-log-react-backup" ||
    value.version !== 1 ||
    typeof value.createdAt !== "string" ||
    !isRecord(value.data)
  ) {
    return false;
  }
  const data = value.data;
  return (
    typeof data.studioTitle === "string" &&
    typeof data.goalMinutes === "number" &&
    isStudySessionArray(data.sessions) &&
    Array.isArray(data.subjects) &&
    data.subjects.every((subject) => typeof subject === "string") &&
    (!("subjectColors" in data) || isSubjectColorRecord(data.subjectColors)) &&
    typeof data.activeSubject === "string" &&
    isTodoRecord(data.todosByDate) &&
    typeof data.memo === "string" &&
    (data.musicPlatform === "youtube" || data.musicPlatform === "spotify") &&
    typeof data.youtubeId === "string" &&
    typeof data.spotifyPath === "string" &&
    typeof data.selectedDate === "string" &&
    typeof data.calendarMonth === "string" &&
    isCalendarMemoRecord(data.calendarMemosByDate) &&
    isDiaryRecord(data.diaryEntries) &&
    isStickerArray(data.userStickers) &&
    (!("placedItems" in data) || isPlacedItemArray(data.placedItems)) &&
    isSavedDecorationArray(data.savedDecorations) &&
    (data.activeSession === null || isActiveSession(data.activeSession)) &&
    (data.mode === "stopwatch" || data.mode === "timer" || data.mode === "pomodoro") &&
    typeof data.timerMinutes === "number" &&
    typeof data.pomodoroCycles === "number" &&
    typeof data.themeId === "string" &&
    isThemeColors(data.themeColors) &&
    (!("customBgColors" in data) || isStringArray(data.customBgColors)) &&
    (!("customAccentColors" in data) || isStringArray(data.customAccentColors)) &&
    (!("directBaseColor" in data) || typeof data.directBaseColor === "boolean") &&
    (!("backgroundImageDataUrl" in data) || typeof data.backgroundImageDataUrl === "string") &&
    (!("backgroundZoom" in data) || typeof data.backgroundZoom === "number") &&
    (!("backgroundPositionX" in data) || typeof data.backgroundPositionX === "number") &&
    (!("backgroundPositionY" in data) || typeof data.backgroundPositionY === "number") &&
    (!("backgroundBrightness" in data) || typeof data.backgroundBrightness === "number") &&
    (!("backgroundLocked" in data) || typeof data.backgroundLocked === "boolean") &&
    typeof data.fontScale === "number" &&
    typeof data.cardTransparency === "number" &&
    typeof data.cardRadius === "number" &&
    typeof data.fontFamily === "string" &&
    isPlannerWidgets(data.plannerWidgets) &&
    isWidgetLayouts(data.widgets) &&
    (!("mobileWidgets" in data) || isWidgetLayouts(data.mobileWidgets)) &&
    typeof data.sidebarCollapsed === "boolean" &&
    (!("titleScale" in data) ||
      (typeof data.titleScale === "number" &&
        data.titleScale >= 0.7 &&
        data.titleScale <= 2.1)) &&
    isAlarmArray(data.alarms) &&
    (!("whiteNoiseVolume" in data) ||
      (typeof data.whiteNoiseVolume === "number" &&
        Number.isFinite(data.whiteNoiseVolume) &&
        data.whiteNoiseVolume >= 0 &&
        data.whiteNoiseVolume <= 100)) &&
    (data.alarmSound === "siren" ||
      data.alarmSound === "horn" ||
      data.alarmSound === "laser" ||
      data.alarmSound === "schoolbell" ||
      (typeof data.alarmSound === "string" &&
        /^custom-sound-\d+$/.test(data.alarmSound)))
  );
}

const INITIAL_WIDGETS: Record<WidgetId, WidgetLayout> = {
  studyTime: { id: "studyTime", title: "오늘 공부 시간", x: 12, y: 10, w: 310, h: 178, baseW: 310, baseH: 178, visible: true, minimized: false, hero: true, zIndex: 11 },
  focusSession: { id: "focusSession", title: "집중 타이머", x: 334, y: 10, w: 340, h: 380, baseW: 340, baseH: 380, visible: true, minimized: false, hero: true, zIndex: 12 },
  subjectStats: { id: "subjectStats", title: "과목별 공부 시간", x: 706, y: 10, w: 320, h: 354, baseW: 320, baseH: 354, visible: true, minimized: false, hero: false, zIndex: 13 },
  todo: { id: "todo", title: "TO-DO LIST", x: 12, y: 200, w: 310, h: 184, baseW: 310, baseH: 184, visible: true, minimized: false, hero: false, zIndex: 14 },
  calendar: { id: "calendar", title: "캘린더", x: 334, y: 402, w: 360, h: 360, baseW: 360, baseH: 360, visible: true, minimized: false, hero: false, zIndex: 15 },
  memo: { id: "memo", title: "메모", x: 706, y: 374, w: 270, h: 184, baseW: 270, baseH: 184, visible: true, minimized: false, hero: false, zIndex: 16 },
  music: { id: "music", title: "MUSIC PLAYER", x: 12, y: 396, w: 310, h: 360, baseW: 310, baseH: 360, visible: true, minimized: false, hero: false, zIndex: 17 },
  room: { id: "room", title: "STUDY ROOM", x: 484, y: 396, w: 310, h: 164, baseW: 310, baseH: 164, visible: false, minimized: false, hero: false, zIndex: 18 },
};

function constrainWidgetToViewport(
  widget: WidgetLayout,
  width: number,
  height: number,
  inset: number,
): WidgetLayout {
  if (width <= 0 || height <= 0) return widget;

  const maxWidth = Math.max(1, width - inset * 2);
  const maxHeight = Math.max(1, height - inset * 2);
  const w = Math.max(1, Math.min(widget.w, maxWidth));
  const h = Math.max(1, Math.min(widget.h, maxHeight));
  const maxX = Math.max(inset, width - inset - w);
  const maxY = Math.max(inset, height - inset - h);

  return {
    ...widget,
    x: Math.min(maxX, Math.max(inset, widget.x)),
    y: Math.min(maxY, Math.max(inset, widget.y)),
    w,
    h,
  };
}

function subjectStatsHeightForCount(count: number) {
  return Math.min(400, 205 + count * 52);
}

const PLANNER_WIDGET_IDS: WidgetId[] = [
  "studyTime",
  "focusSession",
  "subjectStats",
  "todo",
  "calendar",
  "memo",
  "music",
];
const todayKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function colorToRgb(color: string) {
  const normalized = color.replace("#", "");
  const value = Number.parseInt(normalized, 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}

function colorIsDark(color: string) {
  const [red, green, blue] = colorToRgb(color).split(", ").map(Number);
  return (red * 299 + green * 587 + blue * 114) / 1000 < 114.75;
}

function splitSession(
  subject: string,
  start: number,
  end: number,
): StudySession[] {
  const segments: StudySession[] = [];
  let cursor = start;

  while (cursor < end) {
    const date = new Date(cursor);
    const midnight = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
    ).getTime();
    const segmentEnd = Math.min(end, midnight);
    const seconds = Math.floor((segmentEnd - cursor) / 1000);

    if (seconds > 0) {
      segments.push({
        id: `${cursor}-${segments.length}`,
        subject,
        date: todayKey(date),
        seconds,
        startAt: cursor,
        endAt: segmentEnd,
      });
    }

    cursor = segmentEnd;
  }

  return segments;
}

function elapsedSecondsToday(start: number, end: number) {
  const date = new Date(end);
  const midnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  return Math.max(0, Math.floor((end - Math.max(start, midnight)) / 1000));
}

function activeRunEndAt(session: ActiveSession, now: number) {
  if (session.pausedAt !== undefined) return session.startedAt;
  if (session.mode === "stopwatch") return now;

  const remainingSeconds = Math.max(
    0,
    session.durationSeconds - (session.accumulatedSeconds ?? 0),
  );
  return Math.min(now, session.startedAt + remainingSeconds * 1000);
}

function activeRunSeconds(session: ActiveSession, now: number) {
  return Math.max(
    0,
    Math.floor((activeRunEndAt(session, now) - session.startedAt) / 1000),
  );
}

function activeSessionSeconds(session: ActiveSession, now: number) {
  return Math.max(0, Math.floor(session.accumulatedSeconds ?? 0)) +
    activeRunSeconds(session, now);
}

function createPersistentBackup(backup: AppBackup, now: number): AppBackup {
  const activeSession = backup.data.activeSession;
  if (!activeSession || activeSession.pausedAt !== undefined) {
    return { ...backup, createdAt: new Date(now).toISOString() };
  }

  const segmentEndAt = activeRunEndAt(activeSession, now);
  const runSeconds = Math.max(
    0,
    Math.floor((segmentEndAt - activeSession.startedAt) / 1000),
  );
  const elapsedSeconds =
    Math.max(0, Math.floor(activeSession.accumulatedSeconds ?? 0)) +
    runSeconds;
  const completedCountdown =
    activeSession.mode !== "stopwatch" &&
    activeSession.mode !== "pomodoro" &&
    elapsedSeconds >= activeSession.durationSeconds;
  const sessions =
    activeSession.phase !== "break" && segmentEndAt > activeSession.startedAt
      ? [
          ...backup.data.sessions,
          ...splitSession(
            activeSession.subject,
            activeSession.startedAt,
            segmentEndAt,
          ),
        ]
      : backup.data.sessions;

  return {
    ...backup,
    createdAt: new Date(now).toISOString(),
    data: {
      ...backup.data,
      sessions,
      activeSession: completedCountdown
        ? null
        : {
            ...activeSession,
            startedAt: segmentEndAt,
            accumulatedSeconds: elapsedSeconds,
            pausedAt: segmentEndAt,
          },
    },
  };
}

function createPortableBackup(backup: AppBackup, now: number): AppBackup {
  const snapshot = createPersistentBackup(backup, now);
  return snapshot.data.alarmSound.startsWith("custom-sound-")
    ? {
        ...snapshot,
        data: { ...snapshot.data, alarmSound: "siren" },
      }
    : snapshot;
}

function App() {
  const boardRef = useRef<HTMLDivElement>(null);
  const workspaceStageRef = useRef<HTMLElement | null>(null);
  const sidebarStickerLayerRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const widgetPointerActionRef = useRef<WidgetPointerAction | null>(null);
  const widgetPointerFrameRef = useRef<number | null>(null);
  const pendingWidgetPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const desktopViewportScrollRef = useRef({ left: 0, top: 0 });
  const subjectStatsAutoFitEnabledRef = useRef(true);
  const titleResizeActionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    scale: number;
  } | null>(null);
  const whiteNoise = useWhiteNoise();
  const alarms = useAlarms();
  const [now, setNow] = useState(Date.now());
  const [mode, setMode] = useState<TimerMode>("timer");
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(
    null,
  );
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subjectColors, setSubjectColors] = useState<Record<string, string>>({});
  const [activeSubject, setActiveSubject] = useState("");
  const [goalMinutes, setGoalMinutes] = useState(240);
  const [todosByDate, setTodosByDate] = useState<Record<string, Todo[]>>({});
  const [memo, setMemo] = useState("");
  const [musicPlatform, setMusicPlatform] = useState<MusicPlatform>("youtube");
  const [youtubeId, setYoutubeId] = useState("jfKfPfyJRdk");
  const [spotifyPath, setSpotifyPath] = useState(
    "playlist/37i9dQZF1DX8Uebhn9wzrS",
  );
  const [pomodoroCycles, setPomodoroCycles] = useState(0);
  const [mainView, setMainView] = useState<MainView>("planner");
  const [selectedDate, setSelectedDate] = useState(() =>
    todayKey(new Date()),
  );
  const [calendarMonth, setCalendarMonth] = useState(() =>
    todayKey(new Date()).slice(0, 7),
  );
  const [calendarMemosByDate, setCalendarMemosByDate] = useState<
    Record<string, CalendarMemo[]>
  >({});
  const [diaryEntries, setDiaryEntries] = useState<
    Record<string, DiaryEntry>
  >({});
  const [userStickers, setUserStickers] = useState<Sticker[]>([]);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [pendingPlacedItem, setPendingPlacedItem] = useState<PlacedItem | null>(null);
  const [workspaceViewportSize, setWorkspaceViewportSize] = useState({
    width: 0,
    height: 0,
  });
  const [isMobileLayout, setIsMobileLayout] = useState(() =>
    window.matchMedia("(max-width: 600px)").matches,
  );
  const [savedDecorations, setSavedDecorations] = useState<
    SavedDecorationPreset[]
  >([]);
  const [focusSetupOpen, setFocusSetupOpen] = useState(false);
  const [focusStartAt, setFocusStartAt] = useState<number | null>(null);
  const [focusEndAt, setFocusEndAt] = useState<number | null>(null);
  const [focusWarning, setFocusWarning] = useState("");
  const focusActiveRef = useRef(false);
  const focusFullscreenRef = useRef(false);
  const [settingsPanel, setSettingsPanel] = useState<
    "appearance" | "widgets" | null
  >(null);
  const [themeId, setThemeId] = useState("soft-monochrome");
  const [themeColors, setThemeColors] = useState<ThemeColors>({
    background: "#f3f3f1",
    accent: "#4b4e53",
    card: "#fafaf9",
    text: "#2c2e33",
    subText: "#6d7078",
  });
  const [customBgColors, setCustomBgColors] = useState<string[]>([]);
  const [customAccentColors, setCustomAccentColors] = useState<string[]>([]);
  const [directBaseColor, setDirectBaseColor] = useState(false);
  const [backgroundImageDataUrl, setBackgroundImageDataUrl] = useState("");
  const [backgroundZoom, setBackgroundZoom] = useState(100);
  const [backgroundPositionX, setBackgroundPositionX] = useState(50);
  const [backgroundPositionY, setBackgroundPositionY] = useState(50);
  const [backgroundBrightness, setBackgroundBrightness] = useState(100);
  const [backgroundLocked, setBackgroundLocked] = useState(false);
  const [fontScale, setFontScale] = useState(108);
  const [cardTransparency, setCardTransparency] = useState(10);
  const [cardRadius, setCardRadius] = useState(20);
  const [fontFamily, setFontFamily] = useState(PRETENDARD_FONT_FAMILY);
  const [plannerWidgets, setPlannerWidgets] = useState<PlannerWidgets>({
    studyTime: true,
    focusSession: true,
    subjectStats: true,
    todo: true,
    calendar: true,
    memo: true,
    music: true,
  });
  const [desktopWidgets, setDesktopWidgets] =
    useState<Record<WidgetId, WidgetLayout>>(INITIAL_WIDGETS);
  const [mobileWidgets, setMobileWidgets] =
    useState<Record<WidgetId, WidgetLayout> | null>(null);
  const widgets = isMobileLayout
    ? mobileWidgets ?? desktopWidgets
    : desktopWidgets;
  const setWidgets = (update: WidgetLayoutStateAction) => {
    if (isMobileLayout) {
      setMobileWidgets((current) => {
        const base = current ?? desktopWidgets;
        return typeof update === "function" ? update(base) : update;
      });
    } else {
      setDesktopWidgets(update);
    }
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [studioTitle, setStudioTitle] = useState("DE : LOG");
  const [titleScale, setTitleScale] = useState(1);
  const [titleResizeActive, setTitleResizeActive] = useState(false);
  const [dragInteractionActive, setDragInteractionActive] = useState(false);
  const [paneNotice, setPaneNotice] = useState<string | null>(null);
  const [openMobileNavGroup, setOpenMobileNavGroup] =
    useState<MobileNavGroup | null>(null);
  const [displayedPaneNotice, setDisplayedPaneNotice] = useState(paneNotice);
  const [storageReady, setStorageReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState<
    "loading" | "saving" | "saved" | "error"
  >("loading");
  const [storageError, setStorageError] = useState("");
  const appReady = storageStatus !== "loading";

  useEffect(() => {
    if (!openMobileNavGroup) return;

    const closeOnOutsidePointer = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        !mobileNavRef.current?.contains(event.target)
      ) {
        setOpenMobileNavGroup(null);
      }
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpenMobileNavGroup(null);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMobileNavGroup]);

  useEffect(() => {
    if (!isMobileLayout) setOpenMobileNavGroup(null);
  }, [isMobileLayout]);

  useEffect(() => {
    if (paneNotice !== null) {
      setDisplayedPaneNotice(paneNotice);
      return;
    }
    if (displayedPaneNotice === null) return;
    const timeoutId = window.setTimeout(
      () => setDisplayedPaneNotice(null),
      360,
    );
    return () => window.clearTimeout(timeoutId);
  }, [paneNotice, displayedPaneNotice]);

  useEffect(() => {
    if (!appReady) return;
    const stage = workspaceStageRef.current;
    if (!stage) return;

    const measureViewport = () => {
      const width = Math.ceil(stage.clientWidth);
      const height = Math.ceil(stage.clientHeight);
      setWorkspaceViewportSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    };

    const mobileBreakpoint = window.matchMedia("(max-width: 600px)");
    let mobileMode = mobileBreakpoint.matches;
    setIsMobileLayout(mobileMode);
    const updateLayoutMode = () => {
      const nextMobileMode = mobileBreakpoint.matches;
      if (nextMobileMode === mobileMode) return;
      mobileMode = nextMobileMode;
      setIsMobileLayout(nextMobileMode);
    };
    const rememberDesktopScroll = () => {
      if (mobileMode) return;
      desktopViewportScrollRef.current = {
        left: stage.scrollLeft,
        top: stage.scrollTop,
      };
    };
    mobileBreakpoint.addEventListener("change", updateLayoutMode);
    stage.addEventListener("scroll", rememberDesktopScroll, { passive: true });
    measureViewport();
    const observer = new ResizeObserver(measureViewport);
    observer.observe(stage);
    if (boardRef.current) observer.observe(boardRef.current);
    window.addEventListener("resize", measureViewport);
    return () => {
      observer.disconnect();
      mobileBreakpoint.removeEventListener("change", updateLayoutMode);
      stage.removeEventListener("scroll", rememberDesktopScroll);
      window.removeEventListener("resize", measureViewport);
    };
  }, [appReady]);

  useEffect(() => {
    const stage = workspaceStageRef.current;
    if (!stage) return;
    const position = isMobileLayout
      ? { left: 0, top: 0 }
      : desktopViewportScrollRef.current;
    stage.scrollTo(position);
  }, [isMobileLayout]);

  const hasSelectedPlacedItem = placedItems.some((item) => !item.locked);
  useEffect(() => {
    if (!hasSelectedPlacedItem) return;

    function dismissSelection(event: PointerEvent) {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        target.closest(".placed-item, .placed-item-controls")
      ) {
        return;
      }
      setPlacedItems((previous) =>
        previous.map((item) => ({ ...item, locked: true })),
      );
    }

    document.addEventListener("pointerdown", dismissSelection, true);
    return () =>
      document.removeEventListener("pointerdown", dismissSelection, true);
  }, [hasSelectedPlacedItem]);

  useEffect(() => {
    try {
      localStorage.removeItem("delog_studio_v8_state");
      localStorage.removeItem("delog_studio_v7_state");
    } catch (error) {
      console.error("Could not clear the disabled legacy app storage.", error);
    }
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    document.body.style.fontFamily = fontFamily;
  }, [fontFamily]);

  useEffect(() => {
    document.title = studioTitle || "DE : LOG";
  }, [studioTitle]);

  useEffect(() => {
    document.body.style.backgroundColor = themeColors.background;
    document.body.classList.toggle("dark-bg", colorIsDark(themeColors.background));
  }, [themeColors.background]);

  const currentSubject = activeSession
    ? activeSession.subject || "과목 없음"
    : activeSubject || "과목 없음";
  const subjectStatsAutoFit =
    subjectStatsAutoFitEnabledRef.current &&
    subjects.length > 0 &&
    widgets.subjectStats.visible &&
    !widgets.subjectStats.minimized;
  const subjectStatsDisplayHeight = subjectStatsAutoFit
    ? subjectStatsHeightForCount(subjects.length)
    : widgets.subjectStats.h;
  const shouldAutoPositionSubjectMemo =
    subjectStatsAutoFit &&
    widgets.subjectStats.x === INITIAL_WIDGETS.subjectStats.x &&
    widgets.subjectStats.y === INITIAL_WIDGETS.subjectStats.y &&
    widgets.memo.x === INITIAL_WIDGETS.memo.x &&
    widgets.memo.y === INITIAL_WIDGETS.memo.y;
  const subjectMemoTop =
    widgets.subjectStats.y + subjectStatsDisplayHeight + 10;
  const activeMode = activeSession?.mode ?? mode;
  const isCountdown = activeMode !== "stopwatch";
  const currentElapsed = activeSession
    ? activeSessionSeconds(activeSession, now)
    : 0;
  const today = todayKey(new Date(now));
  const todos = todosByDate[today] ?? [];
  const activeTodaySeconds =
    activeSession && activeSession.phase !== "break"
      ? elapsedSecondsToday(
          activeSession.startedAt,
          activeRunEndAt(activeSession, now),
        )
      : 0;
  const todaySeconds =
    sessions.reduce(
      (total, session) =>
        session.date === today ? total + session.seconds : total,
      0,
    ) + activeTodaySeconds;
  const timerLimit =
    activeSession?.durationSeconds ??
    (activeMode === "pomodoro"
      ? 25 * 60
      : activeMode === "timer"
        ? timerMinutes * 60
        : 0);
  const displaySeconds = activeSession
    ? isCountdown
      ? Math.max(0, timerLimit - currentElapsed)
      : currentElapsed
    : isCountdown
      ? timerLimit
      : 0;

  const subjectTotals = useMemo(() => {
    const totals = new Map<string, number>();
    sessions.forEach((session) => {
      if (session.date !== today || !session.subject) return;
      totals.set(
        session.subject,
        (totals.get(session.subject) ?? 0) + session.seconds,
      );
    });
    if (
      activeSession?.phase !== "break" &&
      activeSession?.subject &&
      activeTodaySeconds > 0
    ) {
      totals.set(
        activeSession.subject,
        (totals.get(activeSession.subject) ?? 0) + activeTodaySeconds,
      );
    }
    return totals;
  }, [activeSession, activeTodaySeconds, sessions, today]);

  const studySecondsByDate = useMemo(() => {
    const totals: Record<string, number> = {};
    sessions.forEach((session) => {
      totals[session.date] = (totals[session.date] ?? 0) + session.seconds;
    });
    if (activeSession && activeSession.phase !== "break") {
      totals[today] = (totals[today] ?? 0) + activeTodaySeconds;
    }
    return totals;
  }, [activeSession, activeTodaySeconds, sessions, today]);

  const workspaceBaseWidth = workspaceViewportSize.width;
  const workspaceBaseHeight = workspaceViewportSize.height;
  const widgetInset = isMobileLayout ? 4 : 0;
  const layoutsForViewport = {
    ...widgets,
    memo: shouldAutoPositionSubjectMemo
      ? { ...widgets.memo, y: subjectMemoTop }
      : widgets.memo,
  };
  const maxWidgetRight = Math.max(
    0,
    ...Object.values(layoutsForViewport)
      .filter((widget) => widget.id !== "room")
      .map((widget) => widget.x + widget.w),
    ...placedItems
      .filter((item) => item.host === "board")
      .map((item) => item.x + item.w),
  );
  const maxWidgetBottom = Math.max(
    0,
    ...Object.values(layoutsForViewport)
      .filter((widget) => widget.id !== "room")
      .map((widget) => widget.y + widget.h),
    ...placedItems
      .filter((item) => item.host === "board")
      .map((item) => item.y + item.h),
  );
  const workspaceMetrics = {
    originX: 0,
    originY: 0,
    width: isMobileLayout
      ? workspaceBaseWidth
      : Math.max(workspaceBaseWidth, maxWidgetRight + 24),
    height: isMobileLayout
      ? workspaceBaseHeight
      : Math.max(workspaceBaseHeight, maxWidgetBottom + 24),
  };
  const renderedWidgets = Object.values(layoutsForViewport).reduce(
    (result, widget) => {
      result[widget.id] = constrainWidgetToViewport(
        widget,
        workspaceMetrics.width,
        workspaceMetrics.height,
        widgetInset,
      );
      return result;
    },
    {} as Record<WidgetId, WidgetLayout>,
  );

  function finishSession(automatic = false) {
    if (!activeSession) return;

    const endedAt = Date.now();
    const segmentEndAt = activeRunEndAt(activeSession, endedAt);
    if (
      activeSession.pausedAt === undefined &&
      activeSession.phase !== "break" &&
      segmentEndAt > activeSession.startedAt
    ) {
      setSessions((previous) => [
        ...previous,
        ...splitSession(
          activeSession.subject,
          activeSession.startedAt,
          segmentEndAt,
        ),
      ]);
    }

    if (automatic && activeSession.mode === "pomodoro") {
      if (activeSession.phase === "focus") {
        setPomodoroCycles((cycles) => cycles + 1);
        setActiveSession({
          startedAt: endedAt,
          subject: activeSession.subject,
          mode: "pomodoro",
          phase: "break",
          durationSeconds: 5 * 60,
          accumulatedSeconds: 0,
        });
      } else {
        setActiveSession({
          startedAt: endedAt,
          subject: activeSession.subject,
          mode: "pomodoro",
          phase: "focus",
          durationSeconds: 25 * 60,
          accumulatedSeconds: 0,
        });
      }
      setNow(endedAt);
      return;
    }

    setActiveSession(null);
    setNow(endedAt);
  }

  useEffect(() => {
    if (!activeSession || !isCountdown) return;
    if (currentElapsed >= activeSession.durationSeconds) {
      finishSession(true);
    }
  }, [activeSession, currentElapsed, isCountdown]);

  useEffect(() => {
    if (focusEndAt === null || now < focusEndAt) return;
    finishFocusMode();
  }, [focusEndAt, now]);

  useEffect(() => {
    if (focusEndAt === null) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setFocusWarning(
          "다른 탭이나 창으로 이동했습니다. 집중 모드 화면으로 돌아오세요.",
        );
      }
    };
    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        focusFullscreenRef.current = true;
      } else if (focusFullscreenRef.current) {
        finishFocusMode();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [focusEndAt]);

  function toggleSession(durationMinutes?: number) {
    const changedAt = Date.now();
    if (activeSession) {
      if (activeSession.pausedAt !== undefined) {
        setActiveSession({
          ...activeSession,
          startedAt: changedAt,
          pausedAt: undefined,
        });
        setNow(changedAt);
        return;
      }

      const segmentEndAt = activeRunEndAt(activeSession, changedAt);
      const segmentSeconds = Math.max(
        0,
        Math.floor((segmentEndAt - activeSession.startedAt) / 1000),
      );
      if (
        activeSession.mode !== "stopwatch" &&
        activeSessionSeconds(activeSession, changedAt) >=
          activeSession.durationSeconds
      ) {
        finishSession(true);
        return;
      }
      if (
        activeSession.phase !== "break" &&
        segmentEndAt > activeSession.startedAt
      ) {
        setSessions((previous) => [
          ...previous,
          ...splitSession(
            activeSession.subject,
            activeSession.startedAt,
            segmentEndAt,
          ),
        ]);
      }
      setActiveSession({
        ...activeSession,
        startedAt: changedAt,
        accumulatedSeconds:
          (activeSession.accumulatedSeconds ?? 0) + segmentSeconds,
        pausedAt: changedAt,
      });
      setNow(changedAt);
      return;
    }

    const sessionMode = mode === "pomodoro" ? "timer" : mode;
    if (sessionMode !== mode) setMode(sessionMode);
    const durationSeconds =
      sessionMode === "timer"
        ? (durationMinutes ?? timerMinutes) * 60
        : 0;
    setActiveSession({
      startedAt: changedAt,
      subject: activeSubject,
      mode: sessionMode,
      phase: "focus",
      durationSeconds,
      accumulatedSeconds: 0,
    });
    setNow(changedAt);
  }

  function changeTimerMode(nextMode: TimerMode) {
    if (mode === nextMode && (!activeSession || activeSession.mode === nextMode)) {
      return;
    }
    if (activeSession) finishSession();
    setMode(nextMode);
    setNow(Date.now());
  }

  function resetTimer() {
    if (activeSession) {
      finishSession();
    } else {
      setNow(Date.now());
    }
  }

  function selectSubject(subject: string) {
    setActiveSubject(subject);
    if (!activeSession || activeSession.subject === subject) return;

    const changedAt = Date.now();
    const segmentEndAt = activeRunEndAt(activeSession, changedAt);
    const segmentSeconds = Math.max(
      0,
      Math.floor((segmentEndAt - activeSession.startedAt) / 1000),
    );
    if (
      activeSession.mode !== "stopwatch" &&
      activeSessionSeconds(activeSession, changedAt) >=
        activeSession.durationSeconds
    ) {
      finishSession(true);
      return;
    }
    if (
      activeSession.pausedAt === undefined &&
      activeSession.phase !== "break" &&
      segmentEndAt > activeSession.startedAt
    ) {
      setSessions((previous) => [
        ...previous,
        ...splitSession(
          activeSession.subject,
          activeSession.startedAt,
          segmentEndAt,
        ),
      ]);
    }
    setActiveSession({
      ...activeSession,
      subject,
      startedAt: changedAt,
      accumulatedSeconds:
        (activeSession.accumulatedSeconds ?? 0) + segmentSeconds,
      pausedAt:
        activeSession.pausedAt === undefined ? undefined : changedAt,
    });
    setNow(changedAt);
  }

  function addTodo(text: string) {
    setTodosByDate((previous) => ({
      ...previous,
      [today]: [
        { id: `${Date.now()}-${text}`, text, done: false },
        ...(previous[today] ?? []),
      ],
    }));
  }

  function toggleTodo(id: string) {
    setTodosByDate((previous) => ({
      ...previous,
      [today]: (previous[today] ?? []).map((todo) =>
        todo.id === id ? { ...todo, done: !todo.done } : todo,
      ),
    }));
  }

  function deleteTodo(id: string) {
    setTodosByDate((previous) => ({
      ...previous,
      [today]: (previous[today] ?? []).filter((todo) => todo.id !== id),
    }));
  }

  function addSubject(subject: string, color: string = SUBJECT_COLORS[0]) {
    if (subjects.includes(subject)) return;
    setSubjects((previous) => [...previous, subject]);
    setSubjectColors((previous) => ({ ...previous, [subject]: color }));
    setActiveSubject(subject);
  }

  function renameSubject(subject: string, nextName: string, color: string) {
    const trimmedName = nextName.trim();
    const nameAlreadyExists = subjects.some(
      (existing) => existing === trimmedName && existing !== subject,
    );
    if (!trimmedName || nameAlreadyExists) {
      return false;
    }

    setSubjects((previous) =>
      previous.map((existing) => (existing === subject ? trimmedName : existing)),
    );
    setSubjectColors((previous) => {
      const next = { ...previous };
      delete next[subject];
      next[trimmedName] = color;
      return next;
    });
    setSessions((previous) =>
      previous.map((session) =>
        session.subject === subject
          ? { ...session, subject: trimmedName }
          : session,
      ),
    );
    setActiveSubject((previous) =>
      previous === subject ? trimmedName : previous,
    );
    setActiveSession((previous) =>
      previous?.subject === subject
        ? { ...previous, subject: trimmedName }
        : previous,
    );
    return true;
  }

  function deleteSubject(subject: string) {
    if (!subjects.includes(subject) || activeSession?.subject === subject) {
      return false;
    }

    setSubjects((previous) => previous.filter((existing) => existing !== subject));
    setSubjectColors((previous) => {
      const next = { ...previous };
      delete next[subject];
      return next;
    });
    setActiveSubject((previous) =>
      previous === subject
        ? subjects.find((existing) => existing !== subject) ?? ""
        : previous,
    );
    return true;
  }

  function selectDate(date: string) {
    setSelectedDate(date);
    setCalendarMonth(date.slice(0, 7));
  }

  function addCalendarMemo(
    date: string,
    text: string,
    color = "#111318",
    highlight = "transparent",
  ) {
    setCalendarMemosByDate((previous) => ({
      ...previous,
      [date]: [
        ...(previous[date] ?? []),
        {
          id: `${Date.now()}-${text}`,
          text,
          color,
          highlight,
        },
      ],
    }));
  }

  function deleteCalendarMemo(date: string, id: string) {
    setCalendarMemosByDate((previous) => ({
      ...previous,
      [date]: (previous[date] ?? []).filter((memo) => memo.id !== id),
    }));
  }

  function addCalendarSchedule(item: {
    id: string;
    startDate: string;
    endDate: string;
    text: string;
    completed: boolean;
    periodEnabled: boolean;
    color: string;
    accentColor: string;
  }) {
    setCalendarMemosByDate((previous) => ({
      ...previous,
      [item.startDate]: [
        ...(previous[item.startDate] ?? []).filter(
          (memo) => memo.id !== item.id,
        ),
        item,
      ],
    }));
  }

  function deleteCalendarSchedule(id: string) {
    setCalendarMemosByDate((previous) =>
      Object.fromEntries(
        Object.entries(previous).map(([date, items]) => [
          date,
          items.filter((item) => item.id !== id),
        ]),
      ),
    );
  }

  function toggleCalendarSchedule(id: string) {
    setCalendarMemosByDate((previous) =>
      Object.fromEntries(
        Object.entries(previous).map(([date, items]) => [
          date,
          items.map((item) =>
            item.id === id
              ? { ...item, completed: !(item.completed ?? false) }
              : item,
          ),
        ]),
      ),
    );
  }

  function saveStudySession(
    id: string | null,
    subject: string,
    startAt: number,
    endAt: number,
  ) {
    if (endAt <= startAt) return;
    const newSessions = splitSession(subject, startAt, endAt);
    setSessions((previous) => [
      ...previous.filter((session) => session.id !== id),
      ...newSessions,
    ]);
    addSubject(subject);
  }

  function startFocusMode(minutes: number) {
    if (!window.confirm("정말 집중 모드를 시작할까요?")) return;

    const startedAt = Date.now();
    focusActiveRef.current = true;
    focusFullscreenRef.current = false;
    if (!activeSession) {
      setMode("stopwatch");
      setActiveSession({
        startedAt,
        subject: activeSubject,
        mode: "stopwatch",
        phase: "focus",
        durationSeconds: 0,
        accumulatedSeconds: 0,
      });
    }

    setFocusStartAt(startedAt);
    setFocusEndAt(startedAt + minutes * 60 * 1000);
    setFocusWarning("");
    setFocusSetupOpen(false);

    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        setFocusWarning(
          "브라우저 전체 화면을 사용할 수 없어 일반 화면에서 집중 모드를 계속합니다.",
        );
      });
    } else {
      setFocusWarning(
        "이 브라우저는 전체 화면을 지원하지 않아 일반 화면에서 집중 모드를 계속합니다.",
      );
    }
  }

  function finishFocusMode() {
    if (!focusActiveRef.current) return;
    focusActiveRef.current = false;
    focusFullscreenRef.current = false;
    setFocusStartAt(null);
    setFocusEndAt(null);
    setFocusWarning("");
    if (activeSession) finishSession();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch((error: unknown) => {
        console.error("집중 모드 전체 화면을 종료하지 못했습니다.", error);
      });
    }
  }

  function updateDiaryEntry(date: string, entry: DiaryEntry) {
    setDiaryEntries((previous) => ({ ...previous, [date]: entry }));
  }

  function deleteDiaryEntry(date: string) {
    setDiaryEntries((previous) => {
      const entries = { ...previous };
      delete entries[date];
      return entries;
    });
  }

  function addDiaryDecoration(date: string, src: string, isSticker: boolean) {
    setDiaryEntries((previous) => {
      const entry = previous[date] ?? { title: "", content: "", decos: [] };
      const decos = entry.decos ?? [];
      const index = decos.length;
      const decoration: DiaryDecoration = {
        id: `deco-${Date.now()}-${index}`,
        src,
        isSticker,
        x: 16 + (index * 22) % 140,
        y: 12 + (index * 18) % 70,
        w: isSticker ? 72 : 120,
        h: isSticker ? 72 : 90,
      };
      return {
        ...previous,
        [date]: {
          ...entry,
          decos: [...decos, decoration],
          updatedAt: Date.now(),
        },
      };
    });
  }

  function updateDiaryDecoration(
    date: string,
    id: string,
    patch: Partial<DiaryDecoration>,
  ) {
    setDiaryEntries((previous) => {
      const entry = previous[date];
      if (!entry) return previous;
      return {
        ...previous,
        [date]: {
          ...entry,
          decos: (entry.decos ?? []).map((decoration) =>
            decoration.id === id ? { ...decoration, ...patch } : decoration,
          ),
          updatedAt: Date.now(),
        },
      };
    });
  }

  function clearDiaryDecorations(date: string) {
    setDiaryEntries((previous) => {
      const entry = previous[date] ?? { title: "", content: "", decos: [] };
      return {
        ...previous,
        [date]: { ...entry, decos: [], updatedAt: Date.now() },
      };
    });
  }

  function addPlacedItem(
    src: string,
    isSticker: boolean,
    maxDimension: number,
    details?: Partial<Pick<
      StickerMakerResult,
      "width" | "height" | "naturalWidth" | "naturalHeight" | "cutoutMask"
    >>,
  ) {
    const width = details?.width ?? maxDimension;
    const height = details?.height ?? maxDimension;
    const item: PlacedItem = {
      id: createPlacedItemId(),
      src,
      isSticker,
      host: "board",
      x: 0,
      y: 0,
      w: width,
      h: height,
      rotate: 0,
      opacity: 1,
      zIndex: nextPlannerZIndex(placedItems, widgets),
      locked: true,
      naturalW: details?.naturalWidth,
      naturalH: details?.naturalHeight,
      cutoutMask: details?.cutoutMask ?? null,
    };
    setPlacedItems((previous) =>
      previous.map((placed) => ({ ...placed, locked: true })),
    );
    setPendingPlacedItem(item);
    setPaneNotice(null);

    const image = new Image();
    image.onload = () => {
      const naturalW = details?.naturalWidth || image.naturalWidth || width;
      const naturalH = details?.naturalHeight || image.naturalHeight || height;
      const aspect = naturalW / Math.max(1, naturalH);
      const nextW = details?.width ?? (aspect >= 1 ? maxDimension : Math.max(48, Math.round(maxDimension * aspect)));
      const nextH = details?.height ?? (aspect >= 1 ? Math.max(48, Math.round(maxDimension / aspect)) : maxDimension);
      setPendingPlacedItem((pending) =>
        pending?.id === item.id
          ? { ...pending, w: nextW, h: nextH, naturalW, naturalH }
          : pending,
      );
      setPlacedItems((previous) =>
        previous.map((placed) =>
          placed.id === item.id
            ? {
                ...placed,
                x: Math.round(placed.x + (placed.w - nextW) / 2),
                y: Math.round(placed.y + (placed.h - nextH) / 2),
                w: nextW,
                h: nextH,
                naturalW,
                naturalH,
              }
            : placed,
        ),
      );
    };
    image.src = src;
  }

  function placePendingItem(item: PlacedItem, x: number, y: number) {
    setPlacedItems((previous) => [
      ...previous.map((placed) => ({ ...placed, locked: true })),
      {
        ...item,
        host: "board",
        x,
        y,
        opacity: item.opacity ?? 1,
        zIndex: nextPlannerZIndex(previous, widgets),
        locked: true,
      },
    ]);
    setPendingPlacedItem(null);
  }

  function selectPlacedItem(id: string) {
    setPlacedItems((previous) => {
      const topZIndex = nextPlannerZIndex(previous, widgets);
      return previous.map((item) => ({
        ...item,
        locked: item.id !== id,
        zIndex: item.id === id ? topZIndex : item.zIndex,
      }));
    });
  }

  function deselectPlacedItems() {
    setPlacedItems((previous) =>
      previous.map((item) => ({ ...item, locked: true })),
    );
  }

  function updatePlacedItem(id: string, patch: Partial<PlacedItem>) {
    setPlacedItems((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    );
  }

  function finishPlacedItemDrag(
    id: string,
    globalX: number,
    globalY: number,
    width: number,
    height: number,
  ) {
    const board = boardRef.current;
    if (!board) return;

    const boardBounds = board.getBoundingClientRect();
    const sidebarBounds = sidebarStickerLayerRef.current?.getBoundingClientRect();
    const centerX = globalX + width / 2;
    const centerY = globalY + height / 2;
    const dropOnSidebar =
      !sidebarCollapsed &&
      sidebarBounds &&
      centerX >= sidebarBounds.left &&
      centerX <= sidebarBounds.right &&
      centerY >= sidebarBounds.top &&
      centerY <= sidebarBounds.bottom;
    const host = dropOnSidebar ? "sidebar" : "board";
    const bounds = dropOnSidebar ? sidebarBounds : boardBounds;

    setPlacedItems((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item;

        const x = globalX - bounds.left;
        const y = globalY - bounds.top;
        if (host === "sidebar") {
          return {
            ...item,
            host,
            x: Math.round(x),
            y: Math.round(y),
          };
        }

        const radians = (item.rotate * Math.PI) / 180;
        const rotatedWidth =
          Math.abs(item.w * Math.cos(radians)) +
          Math.abs(item.h * Math.sin(radians));
        const rotatedHeight =
          Math.abs(item.w * Math.sin(radians)) +
          Math.abs(item.h * Math.cos(radians));
        const minX = (rotatedWidth - item.w) / 2;
        const minY = (rotatedHeight - item.h) / 2;
        const maxX = boardBounds.width - (rotatedWidth + item.w) / 2;
        const maxY = boardBounds.height - (rotatedHeight + item.h) / 2;

        return {
          ...item,
          host,
          x:
            maxX < minX
              ? Math.round((boardBounds.width - item.w) / 2)
              : Math.round(Math.max(minX, Math.min(maxX, x))),
          y:
            maxY < minY
              ? Math.round((boardBounds.height - item.h) / 2)
              : Math.round(Math.max(minY, Math.min(maxY, y))),
        };
      }),
    );
  }

  function saveDecorationPreset(name: string) {
    if (savedDecorations.length >= 9) return;
    setSavedDecorations((previous) => [
      ...previous,
      {
        id: `deco-preset-${Date.now()}`,
        name,
        themeId,
        colors: themeColors,
        fontScale,
        fontFamily,
        cardTransparency,
        cardRadius,
        placedItems,
        backgroundImageDataUrl,
        backgroundZoom,
        backgroundPositionX,
        backgroundPositionY,
        backgroundBrightness,
        backgroundLocked,
        directBaseColor,
      },
    ]);
  }

  function applyDecorationPreset(preset: SavedDecorationPreset) {
    setThemeId(preset.themeId);
    setThemeColors(preset.colors);
    setFontScale(preset.fontScale);
    setFontFamily(preset.fontFamily);
    setCardTransparency(preset.cardTransparency);
    setCardRadius(preset.cardRadius);
    setBackgroundImageDataUrl(preset.backgroundImageDataUrl ?? "");
    setBackgroundZoom(preset.backgroundZoom ?? 100);
    setBackgroundPositionX(preset.backgroundPositionX ?? 50);
    setBackgroundPositionY(preset.backgroundPositionY ?? 50);
    setBackgroundBrightness(preset.backgroundBrightness ?? 100);
    setBackgroundLocked(preset.backgroundLocked ?? false);
    setDirectBaseColor(preset.directBaseColor ?? false);
    setPlacedItems(normalizePlacedItems(preset.placedItems));
  }

  function changeTheme(id: string, colors: ThemeColors) {
    setThemeId(id);
    setThemeColors(colors);
    setDirectBaseColor(false);
  }

  function changeThemeColor(key: keyof ThemeColors, value: string) {
    setThemeId("custom");
    if (key === "card" || key === "text") {
      setDirectBaseColor(true);
      setThemeColors((previous) => ({ ...previous, [key]: value }));
      return;
    }

    setThemeColors((previous) => {
      const next = { ...previous, [key]: value };
      if (!directBaseColor && (key === "background" || key === "accent")) {
        const dark = colorIsDark(key === "background" ? value : previous.background);
        next.text = dark ? "#f4f6fa" : "#111318";
        next.subText = dark ? "#cbd5e1" : "#5c6372";
      }
      return next;
    });
  }

  function addPaletteColor(key: "background" | "accent", color: string) {
    const setColors = key === "background" ? setCustomBgColors : setCustomAccentColors;
    setColors((previous) =>
      previous.includes(color.toLowerCase())
        ? previous
        : [...previous, color.toLowerCase()],
    );
    changeThemeColor(key, color);
  }

  function resetDirectBaseColor() {
    changeTheme("soft-monochrome", {
      background: "#f5f5f4",
      accent: "#7d8188",
      card: "#fcfcfb",
      text: "#2c2e33",
      subText: "#6d7078",
    });
  }

  function changeBackgroundImage(dataUrl: string) {
    setBackgroundImageDataUrl(dataUrl);
    setBackgroundZoom(100);
    setBackgroundPositionX(50);
    setBackgroundPositionY(50);
    setBackgroundBrightness(100);
    setBackgroundLocked(false);
  }

  function clearBackgroundImage() {
    setBackgroundImageDataUrl("");
    setBackgroundZoom(100);
    setBackgroundPositionX(50);
    setBackgroundPositionY(50);
    setBackgroundBrightness(100);
    setBackgroundLocked(false);
  }

  function changeWidgetVisibility(key: WidgetKey, visible: boolean) {
    setPlannerWidgets((previous) => ({ ...previous, [key]: visible }));
    const widgetId: WidgetId = key;
    const updateVisibility = (previous: Record<WidgetId, WidgetLayout>) => ({
      ...previous,
      [widgetId]: { ...previous[widgetId], visible },
    });
    setDesktopWidgets(updateVisibility);
    setMobileWidgets((previous) =>
      previous ? updateVisibility(previous) : previous,
    );
  }

  function setWidgetMinimized(id: WidgetId, minimized: boolean) {
    const updateMinimized = (previous: Record<WidgetId, WidgetLayout>) => ({
      ...previous,
      [id]: { ...previous[id], minimized },
    });
    setDesktopWidgets(updateMinimized);
    setMobileWidgets((previous) =>
      previous ? updateMinimized(previous) : previous,
    );
  }

  function applyLayoutPreset(preset: LayoutPreset) {
    subjectStatsAutoFitEnabledRef.current = false;
    const boardWidth = Math.max(760, boardRef.current?.clientWidth ?? 980);
    const boardHeight = Math.max(480, boardRef.current?.clientHeight ?? 600);
    const gap = 12;
    const padding = 12;

    setWidgets((current) => {
      const next = { ...current };
      const place = (
        id: WidgetId,
        x: number,
        y: number,
        w: number,
        h: number,
        zIndex?: number,
      ) => {
        next[id] = {
          ...next[id],
          x,
          y,
          w,
          h,
          minimized: false,
          ...(zIndex === undefined ? {} : { zIndex }),
        };
      };

      if (preset === "grid") {
        const columns = 3;
        const rows = Math.ceil(PLANNER_WIDGET_IDS.length / columns);
        const columnWidth = Math.floor(
          (boardWidth - padding * 2 - gap * (columns - 1)) / columns,
        );
        const rowHeight = Math.max(
          132,
          Math.floor((boardHeight - padding * 2 - gap * (rows - 1)) / rows),
        );
        PLANNER_WIDGET_IDS.forEach((id, index) => {
          const column = index % columns;
          const row = Math.floor(index / columns);
          place(
            id,
            padding + column * (columnWidth + gap),
            padding + row * (rowHeight + gap),
            columnWidth,
            rowHeight,
          );
        });
      } else if (preset === "focus-top") {
        const topHeight = Math.max(
          150,
          Math.floor((boardHeight - padding * 2 - gap * 2) * 0.36),
        );
        const middleHeight = Math.max(
          135,
          Math.floor((boardHeight - padding * 2 - gap * 2) * 0.34),
        );
        const bottomHeight = Math.max(
          115,
          boardHeight - padding * 2 - gap * 2 - topHeight - middleHeight,
        );
        const halfWidth = Math.floor(
          (boardWidth - padding * 2 - gap) / 2,
        );
        const thirdWidth = Math.floor(
          (boardWidth - padding * 2 - gap * 2) / 3,
        );
        const middleY = padding + topHeight + gap;
        const bottomY = middleY + middleHeight + gap;
        place("studyTime", padding, padding, halfWidth, topHeight);
        place(
          "focusSession",
          padding + halfWidth + gap,
          padding,
          boardWidth - padding * 2 - halfWidth - gap,
          topHeight,
        );
        place("subjectStats", padding, middleY, thirdWidth, middleHeight);
        place("todo", padding + thirdWidth + gap, middleY, thirdWidth, middleHeight);
        place(
          "calendar",
          padding + (thirdWidth + gap) * 2,
          middleY,
          boardWidth - padding * 2 - (thirdWidth + gap) * 2,
          middleHeight,
        );
        place("memo", padding, bottomY, thirdWidth, bottomHeight);
        place(
          "music",
          padding + thirdWidth + gap,
          bottomY,
          boardWidth - padding * 2 - thirdWidth - gap,
          bottomHeight,
        );
      } else if (preset === "split-2col") {
        const leftWidth = Math.floor(
          (boardWidth - padding * 2 - gap) * 0.46,
        );
        const rightWidth = boardWidth - padding * 2 - gap - leftWidth;
        const leftIds: WidgetId[] = [
          "studyTime",
          "focusSession",
          "subjectStats",
          "music",
        ];
        const rightIds: WidgetId[] = ["todo", "calendar", "memo"];
        const leftHeight = Math.max(
          115,
          Math.floor(
            (boardHeight - padding * 2 - gap * (leftIds.length - 1)) /
              leftIds.length,
          ),
        );
        const rightHeight = Math.max(
          130,
          Math.floor(
            (boardHeight - padding * 2 - gap * (rightIds.length - 1)) /
              rightIds.length,
          ),
        );
        leftIds.forEach((id, index) =>
          place(
            id,
            padding,
            padding + index * (leftHeight + gap),
            leftWidth,
            leftHeight,
          ),
        );
        rightIds.forEach((id, index) =>
          place(
            id,
            padding + leftWidth + gap,
            padding + index * (rightHeight + gap),
            rightWidth,
            rightHeight,
          ),
        );
      } else if (preset === "compact-dock") {
        const dockHeight = Math.max(145, Math.floor(boardHeight * 0.3));
        const dockY = boardHeight - padding - dockHeight;
        const dockIds: WidgetId[] = [
          "studyTime",
          "focusSession",
          "todo",
          "calendar",
          "music",
        ];
        const itemWidth = Math.floor(
          (boardWidth - padding * 2 - gap * (dockIds.length - 1)) /
            dockIds.length,
        );
        dockIds.forEach((id, index) =>
          place(
            id,
            padding + index * (itemWidth + gap),
            dockY,
            itemWidth,
            dockHeight,
          ),
        );
        place("subjectStats", padding, padding, 250, 150);
        place("memo", boardWidth - padding - 250, padding, 250, 150);
      } else if (preset === "cascade") {
        const cardWidth = Math.min(340, Math.floor(boardWidth * 0.36));
        const cardHeight = Math.min(185, Math.floor(boardHeight * 0.32));
        const stepX = Math.max(
          40,
          Math.floor(
            (boardWidth - padding * 2 - cardWidth) /
              Math.max(1, PLANNER_WIDGET_IDS.length - 1),
          ),
        );
        const stepY = Math.max(
          24,
          Math.floor(
            (boardHeight - padding * 2 - cardHeight) /
              Math.max(1, PLANNER_WIDGET_IDS.length - 1),
          ),
        );
        PLANNER_WIDGET_IDS.forEach((id, index) =>
          place(
            id,
            padding + index * stepX,
            padding + index * stepY,
            cardWidth,
            cardHeight,
            12 + index,
          ),
        );
      } else if (preset === "left-sidebar-stack") {
        const stackWidth = Math.min(320, Math.floor(boardWidth * 0.33));
        const itemHeight = Math.max(
          104,
          Math.floor(
            (boardHeight - padding * 2 - gap * (PLANNER_WIDGET_IDS.length - 1)) /
              PLANNER_WIDGET_IDS.length,
          ),
        );
        PLANNER_WIDGET_IDS.forEach((id, index) =>
          place(
            id,
            padding,
            padding + index * (itemHeight + gap),
            stackWidth,
            itemHeight,
          ),
        );
      } else {
        const columnWidth = Math.min(
          310,
          Math.floor((boardWidth - padding * 2 - gap) * 0.32),
        );
        const rightX = boardWidth - padding - columnWidth;
        const leftX = rightX - gap - columnWidth;
        const leftIds: WidgetId[] = [
          "studyTime",
          "focusSession",
          "subjectStats",
          "music",
        ];
        const rightIds: WidgetId[] = ["todo", "calendar", "memo"];
        const leftHeight = Math.max(
          112,
          Math.floor(
            (boardHeight - padding * 2 - gap * (leftIds.length - 1)) /
              leftIds.length,
          ),
        );
        const rightHeight = Math.max(
          130,
          Math.floor(
            (boardHeight - padding * 2 - gap * (rightIds.length - 1)) /
              rightIds.length,
          ),
        );
        leftIds.forEach((id, index) =>
          place(
            id,
            Math.max(padding, leftX),
            padding + index * (leftHeight + gap),
            columnWidth,
            leftHeight,
          ),
        );
        rightIds.forEach((id, index) =>
          place(
            id,
            rightX,
            padding + index * (rightHeight + gap),
            columnWidth,
            rightHeight,
          ),
        );
      }

      return next;
    });
  }

  function resetWidgetLayout() {
    subjectStatsAutoFitEnabledRef.current = true;
    setDesktopWidgets({ ...INITIAL_WIDGETS });
    setMobileWidgets(null);
    setPlannerWidgets({
      studyTime: true,
      focusSession: true,
      subjectStats: true,
      todo: true,
      calendar: true,
      memo: true,
      music: true,
    });
  }

  function bringWidgetToFront(id: WidgetId) {
    setWidgets((previous) => ({
      ...previous,
      [id]: {
        ...previous[id],
        zIndex: nextPlannerZIndex(placedItems, previous),
      },
    }));
  }

  function startWidgetPointer(
    event: ReactPointerEvent<HTMLElement>,
    id: WidgetId,
    mode: WidgetPointerAction["mode"],
    direction = "",
  ) {
    if (isMobileLayout) return;
    if (event.button !== 0) return;
    const widget = renderedWidgets[id];
    const renderedHeight =
      id === "subjectStats" && subjectStatsAutoFit
        ? subjectStatsDisplayHeight
        : widget.h;
    widgetPointerActionRef.current = {
      mode,
      id,
      startX: event.clientX,
      startY: event.clientY,
      x: widget.x,
      y: widget.y,
      w: widget.w,
      h: renderedHeight,
      direction,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragInteractionActive(true);
  }

  function applyWidgetPointerPosition(
    action: WidgetPointerAction,
    clientX: number,
    clientY: number,
  ) {
    if (
      action.mode === "resize" &&
      action.id === "subjectStats" &&
      action.direction !== "r"
    ) {
      subjectStatsAutoFitEnabledRef.current = false;
    }
    const deltaX = clientX - action.startX;
    const deltaY = clientY - action.startY;
    const inset = isMobileLayout ? 4 : 0;
    const maxX = Math.max(inset, workspaceMetrics.width - inset - action.w);
    const maxY = Math.max(inset, workspaceMetrics.height - inset - action.h);
    setWidgets((previous) => {
      const current = previous[action.id];
      if (action.mode === "drag") {
        return {
          ...previous,
          [action.id]: {
            ...current,
            x: Math.min(maxX, Math.max(inset, action.x + deltaX)),
            y: Math.min(maxY, Math.max(inset, action.y + deltaY)),
          },
        };
      }

      const maxWidth = Math.max(
        1,
        workspaceMetrics.width - inset - action.x,
      );
      const maxHeight = Math.max(
        1,
        workspaceMetrics.height - inset - action.y,
      );
      const width = Math.min(maxWidth,
        action.direction === "r" || action.direction === "tr"
          ? Math.max(195, action.w + deltaX)
          : current.w,
      );
      const height = Math.min(maxHeight,
        action.direction === "t" || action.direction === "tr"
          ? Math.max(115, action.h - deltaY)
          : action.direction === "b"
            ? Math.max(115, action.h + deltaY)
            : current.h,
      );
      const resizeMaxY = Math.max(
        inset,
        workspaceMetrics.height - inset - height,
      );
      const y = Math.min(resizeMaxY, Math.max(inset,
        action.direction === "t" || action.direction === "tr"
          ? action.y + (action.h - height)
          : action.y,
      ));
      return {
        ...previous,
        [action.id]: {
          ...current,
          x: action.x,
          y,
          w: width,
          h: height,
        },
      };
    });
  }

  function moveWidgetPointer(event: ReactPointerEvent<HTMLDivElement>) {
    if (!widgetPointerActionRef.current) return;
    pendingWidgetPointerRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
    };
    if (widgetPointerFrameRef.current !== null) return;

    widgetPointerFrameRef.current = window.requestAnimationFrame(() => {
      widgetPointerFrameRef.current = null;
      const action = widgetPointerActionRef.current;
      const pending = pendingWidgetPointerRef.current;
      pendingWidgetPointerRef.current = null;
      if (action && pending) {
        applyWidgetPointerPosition(action, pending.clientX, pending.clientY);
      }
    });
  }

  function finishWidgetPointer() {
    if (widgetPointerFrameRef.current !== null) {
      window.cancelAnimationFrame(widgetPointerFrameRef.current);
      widgetPointerFrameRef.current = null;
    }
    const action = widgetPointerActionRef.current;
    const pending = pendingWidgetPointerRef.current;
    if (action && pending) {
      applyWidgetPointerPosition(action, pending.clientX, pending.clientY);
    }
    pendingWidgetPointerRef.current = null;
    if (action) setDragInteractionActive(false);
    widgetPointerActionRef.current = null;
  }

  function startTitleResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    titleResizeActionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scale: titleScale,
    };
    setTitleResizeActive(true);
    setDragInteractionActive(true);
  }

  function moveTitleResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const action = titleResizeActionRef.current;
    if (!action || action.pointerId !== event.pointerId) return;
    const delta = (event.clientX - action.startX + event.clientY - action.startY) * 0.005;
    setTitleScale(
      Number(Math.max(0.7, Math.min(2.1, action.scale + delta)).toFixed(2)),
    );
  }

  function finishTitleResize(event: ReactPointerEvent<HTMLButtonElement>) {
    if (titleResizeActionRef.current?.pointerId === event.pointerId) {
      titleResizeActionRef.current = null;
      setTitleResizeActive(false);
      setDragInteractionActive(false);
    }
  }

  const backup: AppBackup = useMemo(
    () => ({
      format: "de-log-react-backup",
      version: 1,
      createdAt: new Date().toISOString(),
      data: {
        studioTitle,
        titleScale,
        goalMinutes,
        sessions,
        subjects,
        subjectColors,
        activeSubject,
        todosByDate,
        memo,
        musicPlatform,
        youtubeId,
        spotifyPath,
        selectedDate,
        calendarMonth,
        calendarMemosByDate,
        diaryEntries,
        userStickers,
        placedItems,
        savedDecorations,
        activeSession,
        mode,
        timerMinutes,
        pomodoroCycles,
        themeId,
        themeColors,
        customBgColors,
        customAccentColors,
        directBaseColor,
        backgroundImageDataUrl,
        backgroundZoom,
        backgroundPositionX,
        backgroundPositionY,
        backgroundBrightness,
        backgroundLocked,
        fontScale,
        cardTransparency,
        cardRadius,
        fontFamily,
        plannerWidgets,
        widgets: desktopWidgets,
        ...(mobileWidgets ? { mobileWidgets } : {}),
        sidebarCollapsed,
        alarms: alarms.alarms,
        alarmSound: alarms.selectedSound,
        whiteNoiseVolume: whiteNoise.volume,
      },
    }),
    [
      studioTitle,
      titleScale,
      goalMinutes,
      sessions,
      subjects,
      subjectColors,
      activeSubject,
      todosByDate,
      memo,
      musicPlatform,
      youtubeId,
      spotifyPath,
      selectedDate,
      calendarMonth,
      calendarMemosByDate,
      diaryEntries,
      userStickers,
      placedItems,
      savedDecorations,
      activeSession,
      mode,
      timerMinutes,
      pomodoroCycles,
      themeId,
      themeColors,
      customBgColors,
      customAccentColors,
      directBaseColor,
      backgroundImageDataUrl,
      backgroundZoom,
      backgroundPositionX,
      backgroundPositionY,
      backgroundBrightness,
      backgroundLocked,
      fontScale,
      cardTransparency,
      cardRadius,
      fontFamily,
      plannerWidgets,
      desktopWidgets,
      mobileWidgets,
      sidebarCollapsed,
      alarms.alarms,
      alarms.selectedSound,
      alarms.customSounds,
      whiteNoise.volume,
    ],
  );

  function restoreBackup(value: unknown): string | null {
    if (!isAppBackup(value)) {
      return "DE : LOG React 백업 파일이 아니거나 데이터 형식이 올바르지 않습니다.";
    }

    const data = value.data;
    setStudioTitle(data.studioTitle);
    setTitleScale(data.titleScale ?? 1);
    setGoalMinutes(data.goalMinutes);
    setSessions(data.sessions);
    setSubjects(data.subjects);
    setSubjectColors(data.subjectColors ?? {});
    setActiveSubject(data.activeSubject);
    setTodosByDate(data.todosByDate);
    setMemo(data.memo);
    setMusicPlatform(data.musicPlatform);
    setYoutubeId(data.youtubeId);
    setSpotifyPath(data.spotifyPath);
    setSelectedDate(data.selectedDate);
    setCalendarMonth(data.calendarMonth);
    setCalendarMemosByDate(
      normalizeCalendarMemoRecord(data.calendarMemosByDate),
    );
    setDiaryEntries(data.diaryEntries);
    setUserStickers(data.userStickers);
    setPlacedItems(normalizePlacedItems(data.placedItems));
    setSavedDecorations(data.savedDecorations);
    setActiveSession(data.activeSession);
    setMode(data.mode);
    setTimerMinutes(data.timerMinutes);
    setPomodoroCycles(data.pomodoroCycles);
    setThemeId(data.themeId);
    setThemeColors(data.themeColors);
    setCustomBgColors(data.customBgColors ?? []);
    setCustomAccentColors(data.customAccentColors ?? []);
    setDirectBaseColor(data.directBaseColor ?? false);
    setBackgroundImageDataUrl(data.backgroundImageDataUrl ?? "");
    setBackgroundZoom(data.backgroundZoom ?? 100);
    setBackgroundPositionX(data.backgroundPositionX ?? 50);
    setBackgroundPositionY(data.backgroundPositionY ?? 50);
    setBackgroundBrightness(data.backgroundBrightness ?? 100);
    setBackgroundLocked(data.backgroundLocked ?? false);
    setFontScale(data.fontScale);
    setCardTransparency(data.cardTransparency);
    setCardRadius(data.cardRadius);
    setFontFamily(data.fontFamily);
    setPlannerWidgets(data.plannerWidgets);
    setDesktopWidgets(data.widgets);
    setMobileWidgets(data.mobileWidgets ?? null);
    subjectStatsAutoFitEnabledRef.current = false;
    setSidebarCollapsed(data.sidebarCollapsed);
    alarms.replace(data.alarms, data.alarmSound);
    whiteNoise.changeVolume(data.whiteNoiseVolume ?? whiteNoise.volume);
    setMainView("planner");
    setNow(Date.now());
    setStorageError("");
    setStorageReady(true);
    setStorageStatus("saving");
    return null;
  }

  useEffect(() => {
    let cancelled = false;
    readBrowserState()
      .then((savedState) => {
        if (cancelled) return;
        if (savedState === null) {
          setStorageReady(true);
          setStorageStatus("saved");
          return;
        }

        const restoreError = restoreBackup(savedState);
        if (restoreError) {
          setStorageError(restoreError);
          setStorageStatus("error");
          return;
        }
        setStorageReady(true);
        setStorageStatus("saved");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        console.error("Could not load DE : LOG browser data.", loadError);
        setStorageError(
          loadError instanceof Error
            ? loadError.message
            : "브라우저에 저장된 데이터를 불러오지 못했습니다.",
        );
        setStorageStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeSessionCheckpoint =
    activeSession && activeSession.pausedAt === undefined
      ? Math.floor(now / 10000)
      : 0;
  useEffect(() => {
    if (!storageReady || dragInteractionActive || titleResizeActive) return;

    const timeoutId = window.setTimeout(() => {
      setStorageStatus("saving");
      setStorageError("");
      void writeBrowserState(createPersistentBackup(backup, Date.now()))
        .then(() => setStorageStatus("saved"))
        .catch((saveError: unknown) => {
          console.error("Could not save DE : LOG browser data.", saveError);
          setStorageError(
            saveError instanceof Error
              ? saveError.message
              : "브라우저에 데이터를 저장하지 못했습니다.",
          );
          setStorageStatus("error");
        });
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [
    activeSessionCheckpoint,
    backup,
    dragInteractionActive,
    storageReady,
    titleResizeActive,
  ]);

  const themeStyle = {
    "--bg-color": themeColors.background,
    "--accent-color": themeColors.accent,
    "--accent-soft": `rgba(${colorToRgb(themeColors.accent)}, 0.13)`,
    "--accent-contrast": colorIsDark(themeColors.accent) ? "#ffffff" : "#111318",
    "--card-rgb": colorToRgb(themeColors.card),
    "--card-transparency": String(cardTransparency / 100),
    "--card-radius": `${cardRadius}px`,
    "--text-main": themeColors.text,
    "--text-sub":
      directBaseColor
        ? themeColors.text
        : themeColors.subText ??
          (colorIsDark(themeColors.background) ? "#cbd5e1" : "#5c6372"),
    "--font-scale": String(fontScale / 100),
    "--title-scale": String(titleScale),
    "--font-family": fontFamily,
    "--ui-font": fontFamily,
  } as CSSProperties & Record<
    | "--bg-color"
    | "--accent-color"
    | "--accent-soft"
    | "--accent-contrast"
    | "--card-rgb"
    | "--card-transparency"
    | "--card-radius"
    | "--text-main"
    | "--text-sub"
    | "--font-scale"
    | "--title-scale"
    | "--font-family"
    | "--ui-font",
    string
  >;

  if (storageStatus === "loading") {
    return (
      <main
        role="status"
        style={{
          display: "grid",
          minHeight: "100dvh",
          placeItems: "center",
          background: themeColors.background,
          color: themeColors.text,
          fontFamily,
          fontWeight: 700,
        }}
      >
        저장된 플래너 데이터를 불러오는 중...
      </main>
    );
  }

  return (
    <>
      {backgroundImageDataUrl && mainView === "planner" && (
        <BackgroundPhotoLayer
          src={backgroundImageDataUrl}
          zoom={backgroundZoom}
          positionX={backgroundPositionX}
          positionY={backgroundPositionY}
          brightness={backgroundBrightness}
        />
      )}
      <div
      className={`app-shell${sidebarCollapsed ? " sidebar-collapsed" : ""}`}
      style={themeStyle}
      onPointerMove={moveWidgetPointer}
      onPointerUp={finishWidgetPointer}
      onPointerCancel={finishWidgetPointer}
    >
      <aside
        className={`main-sidebar${sidebarCollapsed ? " collapsed" : ""}`}
        aria-label="사이드바 메뉴"
      >
        <nav className="mobile-top-nav" aria-label="상단 메뉴" ref={mobileNavRef}>
          <button
            type="button"
            className="mobile-top-nav-brand"
            aria-label="DE:LOG 플래너로 이동"
            onClick={() => {
              setMainView("planner");
              setOpenMobileNavGroup(null);
            }}
          >
            <span className="mobile-top-nav-brand-mark" aria-hidden="true">
              D:L
            </span>
            <span className="mobile-top-nav-brand-name">DE:LOG</span>
          </button>
          <div className="mobile-top-nav-groups">
            <div className="mobile-top-nav-group">
              <button
                type="button"
                className="mobile-top-nav-trigger"
                aria-haspopup="menu"
                aria-expanded={openMobileNavGroup === "decorate"}
                onClick={() =>
                  setOpenMobileNavGroup((group) =>
                    group === "decorate" ? null : "decorate",
                  )
                }
              >
                <svg className="sidebar-svg" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
                </svg>
                꾸미기
                <span aria-hidden="true">▾</span>
              </button>
              {openMobileNavGroup === "decorate" && (
                <div className="mobile-top-nav-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setSettingsPanel("appearance");
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    테마
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setSettingsPanel("widgets");
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    위젯
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setPaneNotice("꾸미기");
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    꾸미기
                  </button>
                </div>
              )}
            </div>
            <div className="mobile-top-nav-group mobile-top-nav-group-tools">
              <button
                type="button"
                className="mobile-top-nav-trigger"
                aria-haspopup="menu"
                aria-expanded={openMobileNavGroup === "tools"}
                onClick={() =>
                  setOpenMobileNavGroup((group) =>
                    group === "tools" ? null : "tools",
                  )
                }
              >
                <svg className="sidebar-svg" viewBox="0 0 24 24" aria-hidden="true">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                집중 도구
                <span aria-hidden="true">▾</span>
              </button>
              {openMobileNavGroup === "tools" && (
                <div className="mobile-top-nav-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setPaneNotice("백색소음");
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    백색소음
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setPaneNotice("알람");
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    알람
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    disabled
                    title="추후 제공 예정"
                  >
                    스터디룸
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mobile-top-nav-item"
                    onClick={() => {
                      setFocusSetupOpen(true);
                      setOpenMobileNavGroup(null);
                    }}
                  >
                    집중 모드
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            className="mobile-top-nav-account"
            onClick={() => {
              setPaneNotice("계정");
              setOpenMobileNavGroup(null);
            }}
          >
            <svg className="sidebar-svg" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            계정
          </button>
        </nav>
        <div className="sidebar-top-group">
          <button
            type="button"
            className="sidebar-brand"
            title="홈 대시보드로 이동"
            onClick={() => setMainView("planner")}
          >
            <span className="brand-symbol">D:L</span>
            <span className="brand-text">DE : LOG</span>
          </button>
          <div className="sidebar-divider" />
          <nav className="sidebar-nav-list" aria-label="주요 화면">
            <button
              type="button"
              className="sidebar-nav-btn"
              onClick={() => setMainView("planner")}
            >
              <span className="sidebar-svg planner-sidebar-svg" aria-hidden="true" />
              <span className="nav-label">플래너</span>
            </button>
            <button
              type="button"
              className="sidebar-nav-btn"
              onClick={() => setMainView("calendar")}
            >
              <svg className="sidebar-svg calendar-sidebar-svg" viewBox="0 0 24 24" aria-hidden="true">
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
              </svg>
              <span className="nav-label">캘린더</span>
            </button>
            <button
              type="button"
              className="sidebar-nav-btn"
              onClick={() => setMainView("diary")}
            >
              <span className="sidebar-svg diary-sidebar-svg" aria-hidden="true" />
              <span className="nav-label">일기</span>
            </button>
          </nav>
          <div className="sidebar-divider" />
          <nav className="sidebar-nav-list" aria-label="꾸미기 설정">
            <button className={`sidebar-nav-btn${settingsPanel === "appearance" ? " active" : ""}`} type="button" onClick={() => setSettingsPanel("appearance")}>
              <svg className="sidebar-svg" viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
              <span className="nav-label">테마</span>
            </button>
            <button className={`sidebar-nav-btn${settingsPanel === "widgets" ? " active" : ""}`} type="button" onClick={() => setSettingsPanel("widgets")}>
              <svg className="sidebar-svg widget-sidebar-svg" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="1.5" y="1.5" width="5.8" height="5.8" rx="1.6" />
                <path d="M13.6 1.8V7M10.7 4.4h5.8" strokeLinecap="round" />
                <rect x="1.5" y="10.7" width="5.8" height="5.8" rx="1.6" />
                <rect x="10.7" y="10.7" width="5.8" height="5.8" rx="1.6" />
              </svg>
              <span className="nav-label">위젯</span>
            </button>
            <button className={`sidebar-nav-btn${paneNotice === "꾸미기" ? " active" : ""}`} type="button" onClick={() => setPaneNotice("꾸미기")}>
              <svg className="sidebar-svg" viewBox="0 0 24 24"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
              <span className="nav-label">꾸미기</span>
            </button>
          </nav>
          <div className="sidebar-divider" />
          <nav className="sidebar-nav-list" aria-label="도구">
            <button className={`sidebar-nav-btn${paneNotice === "백색소음" ? " active" : ""}`} type="button" onClick={() => setPaneNotice("백색소음")}>
              <svg className="sidebar-svg" viewBox="0 0 24 24"><path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/></svg>
              <span className="nav-label">백색소음</span>
            </button>
            <button className={`sidebar-nav-btn${paneNotice === "알람" ? " active" : ""}`} type="button" onClick={() => setPaneNotice("알람")}>
              <svg className="sidebar-svg" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/></svg>
              <span className="nav-label">알람</span>
            </button>
            <button className="sidebar-nav-btn" type="button" disabled title="추후 제공 예정" aria-label="스터디룸">
              <svg className="sidebar-svg" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <span className="nav-label">스터디룸</span>
            </button>
            <button className="sidebar-nav-btn" type="button" onClick={() => setFocusSetupOpen(true)}>
              <svg className="sidebar-svg" viewBox="0 0 24 24"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span className="nav-label">집중 모드</span>
            </button>
          </nav>
        </div>
        <div className="sidebar-bottom-group">
          <button className={`sidebar-nav-btn${paneNotice === "계정" ? " active" : ""}`} type="button" onClick={() => setPaneNotice("계정")}>
            <svg className="sidebar-svg" viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <span className="nav-label">계정</span>
          </button>
          <div className="sidebar-divider" />
          <button
            type="button"
            className="sidebar-nav-btn sidebar-collapse-btn"
            title="사이드바 접기/펼치기"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <svg className="sidebar-svg collapse-icon" viewBox="0 0 24 24"><line x1="4" y1="4" x2="4" y2="20"/><polyline points="14 7 9 12 14 17"/><line x1="9" y1="12" x2="21" y2="12"/></svg>
            <span className="nav-label">{sidebarCollapsed ? "펼치기" : "접기"}</span>
          </button>
        </div>
        <div ref={sidebarStickerLayerRef} className="sidebar-sticker-layer">
          <PlacedItemsLayer
            items={placedItems.filter((item) => item.host === "sidebar")}
            active={!sidebarCollapsed}
            onSelect={selectPlacedItem}
            onDeselect={deselectPlacedItems}
            onUpdate={updatePlacedItem}
            onInteractionChange={setDragInteractionActive}
            onDrop={finishPlacedItemDrag}
            onDelete={(id) =>
              setPlacedItems((previous) =>
                previous.filter((item) => item.id !== id),
              )
            }
          />
        </div>
      </aside>

      <div className="main-column">
        <header className="top-bar">
          <div className="top-left">
            <div className="studio-title-wrap" title="클릭해 수정하거나 우측 핸들로 크기 조절">
              <input
                type="text"
                className="studio-title"
                value={studioTitle}
                maxLength={32}
                onChange={(event) => setStudioTitle(event.target.value)}
                aria-label="스튜디오 제목"
              />
              <button
                type="button"
                className={`title-resize-handle${titleResizeActive ? " active" : ""}`}
                title="드래그하여 제목 크기 조절"
                aria-label="제목 크기 조절"
                onPointerDown={startTitleResize}
                onPointerMove={moveTitleResize}
                onPointerUp={finishTitleResize}
                onPointerCancel={finishTitleResize}
                onKeyDown={(event) => {
                  if (
                    event.key !== "ArrowUp" &&
                    event.key !== "ArrowRight" &&
                    event.key !== "ArrowDown" &&
                    event.key !== "ArrowLeft"
                  ) {
                    return;
                  }
                  event.preventDefault();
                  const direction =
                    event.key === "ArrowUp" || event.key === "ArrowRight"
                      ? 1
                      : -1;
                  setTitleScale((scale) =>
                    Number(Math.max(0.7, Math.min(2.1, scale + direction * 0.05)).toFixed(2)),
                  );
                }}
              >
                ↗
              </button>
            </div>
          </div>
        </header>

        <main
          className={`workspace-stage${mainView === "planner" ? " planner-fixed-stage" : ""}`}
          ref={workspaceStageRef}
        >
          <section className={`view-section${mainView === "planner" ? " active" : ""}`} id="view-home">
            <div
              className="glass-board"
              ref={boardRef}
              style={{
                width: workspaceViewportSize.width
                  ? `${workspaceMetrics.width}px`
                  : undefined,
                height: !isMobileLayout && workspaceViewportSize.height
                  ? `${workspaceMetrics.height}px`
                  : undefined,
              }}
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) deselectPlacedItems();
              }}
            >
              <PlacedItemsLayer
                items={placedItems.filter((item) => item.host === "board")}
                active={mainView === "planner"}
                placement={pendingPlacedItem}
                workspaceOrigin={{
                  x: workspaceMetrics.originX,
                  y: workspaceMetrics.originY,
                }}
                workspaceSize={{
                  width: workspaceMetrics.width,
                  height: workspaceMetrics.height,
                }}
                longPressMoves
                onSelect={selectPlacedItem}
                onDeselect={deselectPlacedItems}
                onUpdate={updatePlacedItem}
                onInteractionChange={setDragInteractionActive}
                onDrop={finishPlacedItemDrag}
                onPlace={placePendingItem}
                onPlacementUpdate={(patch) =>
                  setPendingPlacedItem((pending) =>
                    pending ? { ...pending, ...patch } : pending,
                  )
                }
                onCancelPlacement={() => setPendingPlacedItem(null)}
                onDelete={(id) =>
                  setPlacedItems((previous) =>
                    previous.filter((item) => item.id !== id),
                  )
                }
              />
              {Object.values(renderedWidgets)
                .filter((widget) => widget.visible && widget.id !== "room")
                .map((widget) => (
                  <article
                    key={widget.id}
                    className={`widget-card${widget.hero ? " hero-widget" : ""}${widget.minimized ? " minimized" : ""}${widget.id === "studyTime" ? " study-time-widget-card" : ""}${widget.id === "focusSession" ? " focus-session-widget-card" : ""}${widget.id === "subjectStats" ? " subject-stats-widget-card" : ""}${widget.id === "calendar" ? " calendar-widget-card" : ""}${widget.id === "music" ? " music-widget-card" : ""}${widgetPointerActionRef.current?.id === widget.id ? " dragging-now" : ""}`}
                    onPointerDownCapture={
                      isMobileLayout
                        ? undefined
                        : () => bringWidgetToFront(widget.id)
                    }
                    style={isMobileLayout ? undefined : {
                      left: `${widget.x}px`,
                      top: `${widget.y}px`,
                      width: `${widget.w}px`,
                      height: `${widget.id === "subjectStats" && subjectStatsAutoFit ? Math.min(widget.h, subjectStatsDisplayHeight) : widget.h}px`,
                      zIndex: widget.zIndex,
                    }}
                  >
                    <header
                      className="widget-header"
                      onPointerDown={
                        isMobileLayout
                          ? undefined
                          : (event) => startWidgetPointer(event, widget.id, "drag")
                      }
                    >
                      <button
                        type="button"
                        className="w-ctrl-btn"
                        aria-label={`${widget.title} ${widget.minimized ? "펼치기" : "접기"}`}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={() =>
                          setWidgetMinimized(widget.id, !widget.minimized)
                        }
                      >
                        {widget.minimized ? "+" : "−"}
                      </button>
                      <span className="widget-title-group">{widget.title}</span>
                    </header>
                    <div className={`widget-body${widget.id === "studyTime" ? " study-time-widget-body" : ""}${widget.id === "focusSession" ? " focus-session-widget-body" : ""}${widget.id === "calendar" ? " calendar-widget-body" : ""}`}>
                      {widget.id === "studyTime" && (
                        <StudyTimeWidget
                          totalSeconds={todaySeconds}
                          goalMinutes={goalMinutes}
                          onGoalMinutesChange={setGoalMinutes}
                        />
                      )}
                      {widget.id === "focusSession" && (
                        <FocusTimerWidget
                          mode={mode}
                          activeSession={activeSession}
                          selectedSubject={activeSession ? activeSession.subject : activeSubject}
                          subjects={subjects}
                          subjectColors={subjectColors}
                          displaySeconds={displaySeconds}
                          timerMinutes={timerMinutes}
                          onModeChange={changeTimerMode}
                          onTimerMinutesChange={setTimerMinutes}
                          onSelectSubject={selectSubject}
                          onToggleSession={toggleSession}
                          onReset={resetTimer}
                        />
                      )}
                      {widget.id === "subjectStats" && (
                        <SubjectStatsWidget
                          subjects={subjects}
                          subjectColors={subjectColors}
                          subjectTotals={subjectTotals}
                          todaySeconds={todaySeconds}
                          currentSubject={currentSubject}
                          onSelectSubject={selectSubject}
                          onAddSubject={addSubject}
                          onRenameSubject={renameSubject}
                          onDeleteSubject={deleteSubject}
                        />
                      )}
                      {widget.id === "todo" && (
                        <TodoWidget
                          todos={todos}
                          onAdd={addTodo}
                          onToggle={toggleTodo}
                          onDelete={deleteTodo}
                        />
                      )}
                      {widget.id === "memo" && (
                        <MemoWidget value={memo} onChange={setMemo} />
                      )}
                      {widget.id === "calendar" && (
                        <MiniCalendarWidget
                          selectedDate={selectedDate}
                          month={calendarMonth}
                          today={today}
                          memosByDate={calendarMemosByDate}
                          onSelectDate={selectDate}
                          onChangeMonth={setCalendarMonth}
                          onAddMemo={addCalendarMemo}
                          onDeleteMemo={deleteCalendarMemo}
                        />
                      )}
                      {widget.id === "music" && (
                        <MusicPlayerWidget
                          platform={musicPlatform}
                          youtubeId={youtubeId}
                          spotifyPath={spotifyPath}
                          onPlatformChange={setMusicPlatform}
                          onYoutubeIdChange={setYoutubeId}
                          onSpotifyPathChange={setSpotifyPath}
                        />
                      )}
                    </div>
                    {!isMobileLayout && (widget.id === "calendar"
                      ? (["tr", "r", "b"] as const)
                      : (["tr", "r", "t", "b"] as const)
                    ).map((direction) => (
                      <span
                        key={direction}
                        className={`resize-handle-${direction}`}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          startWidgetPointer(event, widget.id, "resize", direction);
                        }}
                      />
                    ))}
                  </article>
                ))}
            </div>
          </section>
          <section className={`view-section${mainView === "calendar" ? " active" : ""}`} id="view-calendar">
            <div className="subpage-scroll">
              <CalendarView
                selectedDate={selectedDate}
                month={calendarMonth}
                today={today}
                studySecondsByDate={studySecondsByDate}
                memosByDate={calendarMemosByDate}
                onSelectDate={selectDate}
                onChangeMonth={setCalendarMonth}
                onAddSchedule={addCalendarSchedule}
                onDeleteSchedule={deleteCalendarSchedule}
                onToggleSchedule={toggleCalendarSchedule}
                onOpenRecords={(date) => {
                  selectDate(date);
                  setMainView("records");
                }}
              />
            </div>
          </section>
          <section className={`view-section${mainView === "records" ? " active" : ""}`} id="view-records">
            <div className="subpage-scroll">
              <RecordsView
                date={selectedDate}
                month={calendarMonth}
                sessions={sessions}
                subjectColors={subjectColors}
                goalMinutes={goalMinutes}
                onBack={() => setMainView("calendar")}
                onSelectDate={selectDate}
                onSaveSession={saveStudySession}
                onDeleteSession={(id) =>
                  setSessions((previous) =>
                    previous.filter((session) => session.id !== id),
                  )
                }
              />
            </div>
          </section>
          <section className={`view-section${mainView === "diary" ? " active" : ""}`} id="view-diary">
            <div className="subpage-scroll">
              <DiaryView
                date={selectedDate}
                entries={diaryEntries}
                stickers={[...DEFAULT_STICKERS, ...userStickers]}
                onSelectDate={setSelectedDate}
                onChangeEntry={updateDiaryEntry}
                onDeleteEntry={deleteDiaryEntry}
                onAddDecoration={addDiaryDecoration}
                onUpdateDecoration={updateDiaryDecoration}
                onClearDecorations={clearDiaryDecorations}
                onBackToPlanner={() => setMainView("planner")}
              />
            </div>
          </section>
        </main>
      </div>

      <nav className="mobile-dock" aria-label="모바일 하단 내비게이션">
        {([
          ["planner", "플래너"],
          ["calendar", "캘린더"],
          ["diary", "일기"],
        ] as const).map(([view, label]) => (
          <button
            key={view}
            type="button"
            className={`mobile-dock-btn${view === mainView || (view === "calendar" && mainView === "records") ? " active" : ""}`}
            aria-current={view === mainView || (view === "calendar" && mainView === "records") ? "page" : undefined}
            onClick={() => setMainView(view)}
          >
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div
        className={`alarm-ring-banner${alarms.ringingLabel ? " active" : ""}`}
        role={alarms.ringingLabel ? "alert" : undefined}
        aria-live="assertive"
      >
        {alarms.ringingLabel && (
          <>
            <strong>{alarms.ringingLabel}</strong>
            <button type="button" className="ux-action-btn" onClick={alarms.stop}>
              알람 끄기
            </button>
          </>
        )}
      </div>

      <>
          <div
            className={`drawer-backdrop${paneNotice ? " open" : ""}`}
            onClick={() => setPaneNotice(null)}
          />
          <aside
            className={`ux-drawer${paneNotice ? " open" : ""}`}
            aria-label={`${displayedPaneNotice ?? "기능"} 패널`}
            aria-hidden={paneNotice === null}
            inert={paneNotice === null}
          >
            <div className="drawer-header">
              <div className="drawer-header-title"><strong>{displayedPaneNotice}</strong></div>
              <button type="button" className="drawer-fold-btn" onClick={() => setPaneNotice(null)} aria-label="닫기">×</button>
            </div>
            <div className="drawer-body">
              {displayedPaneNotice === "백색소음" ? (
                <WhiteNoisePanel
                  activeType={whiteNoise.activeType}
                  volume={whiteNoise.volume}
                  error={whiteNoise.error}
                  onPlay={whiteNoise.play}
                  onVolumeChange={whiteNoise.changeVolume}
                  onStop={whiteNoise.stop}
                />
              ) : displayedPaneNotice === "알람" ? (
                <AlarmPanel
                  alarms={alarms.alarms}
                  selectedSound={alarms.selectedSound}
                  customSounds={alarms.customSounds}
                  error={alarms.error}
                  onAdd={alarms.add}
                  onToggle={alarms.toggle}
                  onRemove={alarms.remove}
                  onSelectSound={alarms.selectSound}
                  onAddCustomSound={alarms.addCustomSound}
                  onRemoveCustomSound={alarms.removeCustomSound}
                  onPreviewSound={() => {
                    if (alarms.ringingLabel) alarms.stop();
                    alarms.play(alarms.selectedSound, false);
                  }}
                />
              ) : displayedPaneNotice === "계정" ? (
                <AccountPanel
                  backup={createPortableBackup(backup, Date.now())}
                  onRestore={restoreBackup}
                  storageStatus={storageStatus}
                  storageError={storageError}
                />
              ) : displayedPaneNotice === "꾸미기" ? (
                <DecorationPanel
                  userStickers={userStickers}
                  savedPresets={savedDecorations}
                  onAddPhotoToBoard={(src) => addPlacedItem(src, false, 220)}
                  onAddSticker={(sticker) =>
                    setUserStickers((previous) => [...previous, sticker])
                  }
                  onCreateSticker={(result) =>
                    addPlacedItem(result.sticker.src, result.isSticker, 132, result)
                  }
                  onRemoveSticker={(id) =>
                    setUserStickers((previous) =>
                      previous.filter((sticker) => sticker.id !== id),
                    )
                  }
                  onAddToBoard={(sticker) =>
                    addPlacedItem(sticker.src, !sticker.hasBakedBorder, 120, {
                      width: sticker.naturalWidth
                        ? Math.min(120, Math.round(120 * sticker.naturalWidth / Math.max(1, sticker.naturalHeight ?? 1)))
                        : undefined,
                      height: sticker.naturalHeight
                        ? Math.min(120, Math.round(120 * sticker.naturalHeight / Math.max(1, sticker.naturalWidth ?? 1)))
                        : undefined,
                      naturalWidth: sticker.naturalWidth ?? 0,
                      naturalHeight: sticker.naturalHeight ?? 0,
                      cutoutMask: sticker.cutoutMask,
                    })
                  }
                  onSavePreset={saveDecorationPreset}
                  onApplyPreset={applyDecorationPreset}
                  onRemovePreset={(id) =>
                    setSavedDecorations((previous) =>
                      previous.filter((preset) => preset.id !== id),
                    )
                  }
                />
              ) : displayedPaneNotice ? (
                <div className="drawer-pane active">
                  <p>이 기능은 React 이전 작업 중입니다.</p>
                </div>
              ) : null}
            </div>
          </aside>
      </>
      {focusSetupOpen && (
        <FocusModeSetup
          onClose={() => setFocusSetupOpen(false)}
          onStart={startFocusMode}
        />
      )}
      {focusEndAt !== null && focusStartAt !== null && (
        <FocusModeOverlay
          subject={activeSession?.subject ?? currentSubject}
          remainingSeconds={Math.ceil((focusEndAt - now) / 1000)}
          elapsedSeconds={Math.max(0, Math.floor((now - focusStartAt) / 1000))}
          warning={focusWarning}
          onFinish={finishFocusMode}
        />
      )}
      <SettingsPanel
          activeTab={settingsPanel}
          onClose={() => setSettingsPanel(null)}
          themeId={themeId}
          colors={themeColors}
          onThemeChange={changeTheme}
          onColorChange={changeThemeColor}
          customBgColors={customBgColors}
          customAccentColors={customAccentColors}
          onAddPaletteColor={addPaletteColor}
          directBaseColor={directBaseColor}
          onResetDirectBaseColor={resetDirectBaseColor}
          backgroundImageDataUrl={backgroundImageDataUrl}
          backgroundZoom={backgroundZoom}
          backgroundPositionX={backgroundPositionX}
          backgroundPositionY={backgroundPositionY}
          backgroundBrightness={backgroundBrightness}
          backgroundLocked={backgroundLocked}
          onBackgroundImageChange={changeBackgroundImage}
          onBackgroundZoomChange={setBackgroundZoom}
          onBackgroundPositionChange={(x, y) => {
            setBackgroundPositionX(x);
            setBackgroundPositionY(y);
          }}
          onBackgroundBrightnessChange={setBackgroundBrightness}
          onBackgroundLockChange={setBackgroundLocked}
          onBackgroundClear={clearBackgroundImage}
          cardTransparency={cardTransparency}
          onCardTransparencyChange={setCardTransparency}
          cardRadius={cardRadius}
          onCardRadiusChange={setCardRadius}
          fontScale={fontScale}
          onFontScaleChange={setFontScale}
          fontFamily={fontFamily}
          onFontFamilyChange={setFontFamily}
          widgets={plannerWidgets}
          onWidgetChange={changeWidgetVisibility}
          onLayoutPreset={applyLayoutPreset}
          onResetLayout={resetWidgetLayout}
        />
      </div>
    </>
  );
}

export default App;
