export type TimerMode = "stopwatch" | "timer" | "pomodoro";
export type PomodoroPhase = "focus" | "break";

export type StudySession = {
  id: string;
  subject: string;
  date: string;
  seconds: number;
  startAt: number;
  endAt: number;
};

export type ActiveSession = {
  startedAt: number;
  subject: string;
  mode: TimerMode;
  phase: PomodoroPhase;
  durationSeconds: number;
  accumulatedSeconds?: number;
  pausedAt?: number;
};

export type Todo = {
  id: string;
  text: string;
  done: boolean;
};

export type Sticker = {
  id: string;
  name: string;
  src: string;
  hasBakedBorder?: boolean;
  borderWidth?: number;
  naturalWidth?: number;
  naturalHeight?: number;
  cutoutMask?: string | null;
};

export type PlacedItem = {
  id: string;
  src: string;
  isSticker: boolean;
  host: "board" | "sidebar";
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  opacity?: number;
  zIndex: number;
  locked: boolean;
  naturalW?: number;
  naturalH?: number;
  cutoutMask?: string | null;
};
