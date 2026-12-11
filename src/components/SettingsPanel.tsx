import {
  useEffect,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { BackgroundImageEditor } from "./BackgroundImageEditor";
import { PRETENDARD_FONT_FAMILY } from "../constants";

export type WidgetKey =
  | "studyTime"
  | "focusSession"
  | "subjectStats"
  | "todo"
  | "calendar"
  | "memo"
  | "music";

export type LayoutPreset =
  | "grid"
  | "focus-top"
  | "split-2col"
  | "compact-dock"
  | "cascade"
  | "left-sidebar-stack"
  | "right-focus";

export type PlannerWidgets = Record<WidgetKey, boolean>;

export type ThemeColors = {
  background: string;
  accent: string;
  card: string;
  text: string;
  subText?: string;
};

const THEMES: Array<{
  id: string;
  name: string;
  colors: ThemeColors;
  subTextColor: string;
}> = [
  { id: "pastel-mint", name: "허브 그린", colors: { background: "#f3f9f5", accent: "#88bea0", card: "#ffffff", text: "#25332b" }, subTextColor: "#62786c" },
  { id: "pastel-lavender", name: "포도맛 솜사탕", colors: { background: "#f8f4fd", accent: "#b39ddb", card: "#ffffff", text: "#2e253d" }, subTextColor: "#716585" },
  { id: "pastel-sky", name: "소다 젤리", colors: { background: "#f2f8fd", accent: "#82bce3", card: "#ffffff", text: "#213140" }, subTextColor: "#5e748a" },
  { id: "pastel-pink", name: "딸기 우유", colors: { background: "#fef4f6", accent: "#eb9fb0", card: "#ffffff", text: "#3a2429" }, subTextColor: "#806268" },
  { id: "pastel-lemon", name: "바나나 푸딩", colors: { background: "#fefbf0", accent: "#e3c374", card: "#ffffff", text: "#362f1e" }, subTextColor: "#7a7058" },
  { id: "pastel-apricot", name: "살구빛 소원", colors: { background: "#fef5ee", accent: "#eba67c", card: "#ffffff", text: "#38271d" }, subTextColor: "#7d6759" },
  { id: "pastel-periwinkle", name: "스노우 블루벨", colors: { background: "#f2f4fc", accent: "#7589cc", card: "#ffffff", text: "#212638" }, subTextColor: "#5c6480" },
  { id: "pastel-matcha", name: "말차 라떼", colors: { background: "#f5f8f0", accent: "#84a368", card: "#ffffff", text: "#26301e" }, subTextColor: "#627056" },
  { id: "soft-monochrome", name: "소포트 모노크롬", colors: { background: "#f5f5f4", accent: "#7d8188", card: "#fcfcfb", text: "#2c2e33" }, subTextColor: "#6d7078" },
];

const BG_PALETTE = [
  "#fdf3f5", "#fcf4ed", "#fcf9ee", "#f2f8f5", "#f5f8f0", "#f1f7fc",
  "#f2f4fc", "#f6f3fb", "#f3f3f1", "#8e9299", "#1e2024",
];
const ACCENT_PALETTE = [
  "#d98494", "#d48d63", "#c9a959", "#6b9e83", "#84a368", "#639cc9",
  "#7589cc", "#957ec2", "#4b4e53", "#6c727d", "#ffffff",
];

const FONT_OPTIONS = [
  { name: "갈무리9", family: "'Galmuri9', 'Gowun Dodum', sans-serif" },
  { name: "고딕 아니고 고딩체", family: "'GodingFont', 'LeeSeoyun', sans-serif" },
  { name: "고운돋움", family: "'Gowun Dodum', sans-serif" },
  { name: "교보 손글씨 2019", family: "'KyoboHand', 'Gowun Dodum', sans-serif" },
  { name: "굴림체", family: "'GulimFallback', 'JoseonGulim', Gulim, sans-serif" },
  { name: "그리운 묘은또박체", family: "'BelovedMyoeunttobak', 'Gowun Dodum', sans-serif" },
  { name: "나눔고딕", family: "'Nanum Gothic', 'IBM Plex Sans KR', sans-serif" },
  { name: "나눔명조", family: "'Nanum Myeongjo', 'Gowun Batang', serif" },
  { name: "나눔바른고딕", family: "'NanumBarunGothic', 'Nanum Gothic', sans-serif" },
  { name: "나눔스퀘어", family: "'NanumSquare', 'SUITE', sans-serif" },
  { name: "눈누 기초고딕", family: "'NoonnuBasicGothic', 'Pretendard Variable', sans-serif" },
  { name: "동국체", family: "'DONGGUKUNIVERSITY', 'Gowun Dodum', sans-serif" },
  { name: "밝은성모 시력교정체", family: "'BrightSungmoVisionCorrection', 'Gowun Dodum', sans-serif" },
  { name: "부산단디명조", family: "'BusanDandi', 'Nanum Myeongjo', serif" },
  { name: "빙그레체", family: "'Binggrae', 'Gowun Dodum', sans-serif" },
  { name: "세종글꽃체", family: "'SejongGeulggot', 'Gowun Batang', serif" },
  { name: "스위트", family: "'SUITE', 'IBM Plex Sans KR', sans-serif" },
  { name: "이서윤체", family: "'LeeSeoyun', 'Gowun Dodum', sans-serif" },
  { name: "이야기 굵은체", family: "'StoryBold', 'Gowun Dodum', sans-serif" },
  { name: "전주완판본 각체", family: "'JeonjuWanpanbon', 'Gowun Batang', serif" },
  { name: "조선굴림체", family: "'JoseonGulim', 'IBM Plex Sans KR', sans-serif" },
  { name: "프리텐다드", family: PRETENDARD_FONT_FAMILY },
  { name: "히피체", family: "'HippieFont', 'Gowun Dodum', sans-serif" },
  { name: "HS유지체", family: "'HsYuji', 'Gowun Dodum', sans-serif" },
  { name: "IBM Plex Sans KR", family: "'IBM Plex Sans KR', sans-serif" },
  { name: "KoPubWorld 돋움체", family: "'KoPubWorldDotum', 'Pretendard Variable', sans-serif" },
  { name: "Neo둥근고딕Pro", family: "'NeoDunggeunGothicPro', 'Gowun Dodum', sans-serif" },
];

const WIDGET_LABELS: Array<{ id: WidgetKey; label: string }> = [
  { id: "studyTime", label: "오늘 공부 시간" },
  { id: "focusSession", label: "과목 & 집중 타이머" },
  { id: "subjectStats", label: "과목별 공부 시간" },
  { id: "todo", label: "TO-DO LIST" },
  { id: "calendar", label: "캘린더" },
  { id: "memo", label: "메모" },
  { id: "music", label: "MUSIC PLAYER" },
];

type SettingsPanelProps = {
  activeTab: "appearance" | "widgets" | null;
  onClose: () => void;
  themeId: string;
  colors: ThemeColors;
  onThemeChange: (id: string, colors: ThemeColors) => void;
  onColorChange: (key: keyof ThemeColors, value: string) => void;
  customBgColors: string[];
  customAccentColors: string[];
  onAddPaletteColor: (key: "background" | "accent", value: string) => void;
  directBaseColor: boolean;
  onResetDirectBaseColor: () => void;
  backgroundImageDataUrl: string;
  backgroundZoom: number;
  backgroundPositionX: number;
  backgroundPositionY: number;
  backgroundBrightness: number;
  backgroundLocked: boolean;
  onBackgroundImageChange: (dataUrl: string) => void;
  onBackgroundZoomChange: (zoom: number) => void;
  onBackgroundPositionChange: (x: number, y: number) => void;
  onBackgroundBrightnessChange: (brightness: number) => void;
  onBackgroundLockChange: (locked: boolean) => void;
  onBackgroundClear: () => void;
  cardTransparency: number;
  onCardTransparencyChange: (value: number) => void;
  cardRadius: number;
  onCardRadiusChange: (value: number) => void;
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
  fontFamily: string;
  onFontFamilyChange: (family: string) => void;
  widgets: PlannerWidgets;
  onWidgetChange: (key: WidgetKey, visible: boolean) => void;
  onLayoutPreset: (preset: LayoutPreset) => void;
  onResetLayout: () => void;
};

type AccordionProps = {
  title: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

function Accordion({ title, badge, open, onToggle, children }: AccordionProps) {
  return (
    <div className={`ux-accordion${open ? " open" : ""}`}>
      <button type="button" className="ux-accordion-header" onClick={onToggle}>
        <div className="ux-accordion-title-wrap">
          <span className="ux-card-title">{title}</span>
          {badge && <span className="ux-card-badge">{badge}</span>}
        </div>
        <span className="ux-accordion-chevron" aria-hidden="true">
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>
      <div className="ux-accordion-collapse">
        <div className="ux-accordion-collapse-inner">
          <div className="ux-accordion-body">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function SettingsPanel({
  activeTab,
  onClose,
  themeId,
  colors,
  onThemeChange,
  onColorChange,
  customBgColors,
  customAccentColors,
  onAddPaletteColor,
  directBaseColor,
  onResetDirectBaseColor,
  backgroundImageDataUrl,
  backgroundZoom,
  backgroundPositionX,
  backgroundPositionY,
  backgroundBrightness,
  backgroundLocked,
  onBackgroundImageChange,
  onBackgroundZoomChange,
  onBackgroundPositionChange,
  onBackgroundBrightnessChange,
  onBackgroundLockChange,
  onBackgroundClear,
  cardTransparency,
  onCardTransparencyChange,
  cardRadius,
  onCardRadiusChange,
  fontScale,
  onFontScaleChange,
  fontFamily,
  onFontFamilyChange,
  widgets,
  onWidgetChange,
  onLayoutPreset,
  onResetLayout,
}: SettingsPanelProps) {
  const [displayedTab, setDisplayedTab] = useState(activeTab);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    presets: false,
    colors: false,
    card: false,
    typography: false,
    background: false,
  });
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [fontSearch, setFontSearch] = useState("");
  const [bgHexDraft, setBgHexDraft] = useState(colors.background);
  const [accentHexDraft, setAccentHexDraft] = useState(colors.accent);
  const [clipboardNotice, setClipboardNotice] = useState("");

  useEffect(() => {
    if (activeTab !== null) {
      setDisplayedTab(activeTab);
      return;
    }
    if (displayedTab === null) return;
    const timeoutId = window.setTimeout(() => setDisplayedTab(null), 360);
    return () => window.clearTimeout(timeoutId);
  }, [activeTab, displayedTab]);

  useEffect(() => setBgHexDraft(colors.background), [colors.background]);
  useEffect(() => setAccentHexDraft(colors.accent), [colors.accent]);

  function toggleSection(section: string) {
    setOpenSections((previous) => ({
      ...previous,
      [section]: !previous[section],
    }));
  }

  function handleColorChange(key: keyof ThemeColors) {
    return (event: ChangeEvent<HTMLInputElement>) =>
      onColorChange(key, event.target.value);
  }

  function renderPalette(
    palette: string[],
    value: string,
    onChange: (color: string) => void,
    customColors: string[],
  ) {
    return (
      <div className="swatch-grid">
        {[...palette, ...customColors].map((color, index) => (
          <button
            key={`${color}-${index}`}
            type="button"
            className={`swatch-dot${value.toLowerCase() === color ? " selected" : ""}`}
            style={{ background: color }}
            title={color}
            aria-label={color}
            onClick={() => onChange(color)}
          />
        ))}
        <label className="rainbow-picker-circle" title="스포이드로 색상 선택">
          <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m2 22 1-1h3l9-9" />
            <path d="M3 21v-3l9-9" />
            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
          </svg>
          <input
            type="color"
            value={value}
            aria-label="스포이드 색상 선택"
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
      </div>
    );
  }

  function applyHex(key: "background" | "accent", value: string) {
    const normalized = value.trim().startsWith("#") ? value.trim() : `#${value.trim()}`;
    if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      setClipboardNotice("색상 코드는 #RRGGBB 형식으로 입력해 주세요.");
      return;
    }
    const hex = normalized.toLowerCase();
    if (key === "background") setBgHexDraft(hex);
    else setAccentHexDraft(hex);
    onColorChange(key, hex);
    setClipboardNotice("");
  }

  async function copyHex(value: string) {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(value.toUpperCase());
      setClipboardNotice("색상 코드를 복사했어요.");
    } catch (error) {
      console.error("Could not copy the color code.", error);
      setClipboardNotice("클립보드에 복사하지 못했어요.");
    }
  }

  async function pasteHex(key: "background" | "accent") {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable.");
      const value = await navigator.clipboard.readText();
      applyHex(key, value);
    } catch (error) {
      console.error("Could not read the color code from the clipboard.", error);
      setClipboardNotice("클립보드에서 색상 코드를 읽지 못했어요.");
    }
  }

  return (
    <>
      <div
        className={`drawer-backdrop${activeTab ? " open" : ""}`}
        onClick={onClose}
      />
      <aside
        className={`ux-drawer${activeTab ? " open" : ""}`}
        role="dialog"
        aria-modal={activeTab !== null}
        aria-hidden={activeTab === null}
        inert={activeTab === null}
        aria-label={displayedTab === "appearance" ? "테마 설정" : "위젯 설정"}
      >
        <div className="drawer-header">
          <div className="drawer-header-title">
            <strong>{displayedTab === "appearance" ? "테마" : "위젯"}</strong>
          </div>
          <button
            type="button"
            className="drawer-fold-btn"
            title="패널 닫기"
            aria-label="설정 패널 닫기"
            onClick={onClose}
          >
            ‹
          </button>
        </div>
        <div className="drawer-body">
          {displayedTab === "appearance" ? (
            <div className="drawer-pane active">
              <Accordion
                title="테마 프리셋"
                badge={THEMES.find((theme) => theme.id === themeId)?.name}
                open={openSections.presets}
                onToggle={() => toggleSection("presets")}
              >
                <div className="theme-preset-grid">
                  {THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-preset-card${theme.id === themeId ? " selected" : ""}`}
                      style={{ backgroundColor: "#ffffff" }}
                      onClick={() =>
                        onThemeChange(theme.id, {
                          ...theme.colors,
                          subText: theme.subTextColor,
                        })
                      }
                    >
                      <span
                        className="theme-mini-preview"
                        style={{
                          background: theme.colors.background,
                        }}
                      >
                        <span className="theme-mini-card" style={{ background: theme.colors.card }}>
                          <span className="theme-mini-line" style={{ background: theme.colors.text }} />
                          <span
                            className="theme-mini-line"
                            style={{ background: theme.subTextColor, width: "55%" }}
                          />
                        </span>
                        <span className="theme-mini-pill" style={{ background: theme.colors.accent }} />
                      </span>
                      <span className="theme-preset-name">{theme.name}</span>
                    </button>
                  ))}
                </div>
              </Accordion>

              <Accordion
                title="배경색 & 포인트 컬러"
                badge={`${colors.background.toUpperCase()} · ${colors.accent.toUpperCase()}`}
                open={openSections.colors}
                onToggle={() => toggleSection("colors")}
              >
                <div className="ux-card-head">
                  <span style={{ fontSize: 13, fontWeight: 700 }}>배경색</span>
                  <span className="ux-card-badge">{colors.background.toUpperCase()}</span>
                </div>
                {renderPalette(BG_PALETTE, colors.background, (color) => onColorChange("background", color), customBgColors)}
                <div className="hex-copy-row">
                  <input
                    type="text"
                    className="ux-input"
                    value={bgHexDraft}
                    maxLength={7}
                    placeholder="#FFFFFF"
                    aria-label="배경색 코드"
                    onChange={(event) => setBgHexDraft(event.target.value)}
                    onBlur={(event) => applyHex("background", event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                  />
                  <button type="button" className="mini-chip-btn" onClick={() => void copyHex(colors.background)}>복사</button>
                  <button type="button" className="mini-chip-btn" onClick={() => void pasteHex("background")}>붙여넣기</button>
                </div>
                <button type="button" className="ux-action-btn" onClick={() => onAddPaletteColor("background", colors.background)}>
                  배경색 팔레트에 추가
                </button>
                <div style={{ height: 1, background: "rgba(17,19,24,0.08)", margin: "2px 0" }} />
                <div className="ux-card-head">
                  <span style={{ fontSize: 13, fontWeight: 700 }}>포인트 컬러</span>
                  <span className="ux-card-badge">{colors.accent.toUpperCase()}</span>
                </div>
                {renderPalette(ACCENT_PALETTE, colors.accent, (color) => onColorChange("accent", color), customAccentColors)}
                <div className="hex-copy-row">
                  <input
                    type="text"
                    className="ux-input"
                    value={accentHexDraft}
                    maxLength={7}
                    placeholder="#111318"
                    aria-label="포인트 컬러 코드"
                    onChange={(event) => setAccentHexDraft(event.target.value)}
                    onBlur={(event) => applyHex("accent", event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                  />
                  <button type="button" className="mini-chip-btn" onClick={() => void copyHex(colors.accent)}>복사</button>
                  <button type="button" className="mini-chip-btn" onClick={() => void pasteHex("accent")}>붙여넣기</button>
                </div>
                <button type="button" className="ux-action-btn" onClick={() => onAddPaletteColor("accent", colors.accent)}>
                  포인트 컬러 팔레트에 추가
                </button>
                {clipboardNotice && <div role="status">{clipboardNotice}</div>}
              </Accordion>

              <Accordion
                title="카드 컬러 및 스타일"
                badge={`투명 ${cardTransparency}% · ${cardRadius}px`}
                open={openSections.card}
                onToggle={() => toggleSection("card")}
              >
                <div className="direct-color-grid two-col">
                  <label className="direct-color-tile">
                    <span>카드</span>
                    <input type="color" value={colors.card} onChange={handleColorChange("card")} />
                  </label>
                  <label className="direct-color-tile">
                    <span>글자</span>
                    <input type="color" value={colors.text} onChange={handleColorChange("text")} />
                  </label>
                </div>
                {directBaseColor && (
                  <div className="direct-active-banner">사용자 지정 색상 사용 중</div>
                )}
                <button type="button" className="ux-action-btn" onClick={onResetDirectBaseColor}>
                  기본 바탕 색으로
                </button>
                <label>
                  <div className="ux-card-head">
                    <span style={{ fontSize: 13, fontWeight: 700 }}>카드 투명도</span>
                    <span className="ux-card-badge">{cardTransparency}%</span>
                  </div>
                  <input
                    className="ux-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={cardTransparency}
                    onChange={(event) => onCardTransparencyChange(Number(event.target.value))}
                  />
                </label>
                <label>
                  <div className="ux-card-head">
                    <span style={{ fontSize: 13, fontWeight: 700 }}>모서리 라운딩</span>
                    <span className="ux-card-badge">{cardRadius}px</span>
                  </div>
                  <input
                    className="ux-slider"
                    type="range"
                    min={0}
                    max={32}
                    value={cardRadius}
                    onChange={(event) => onCardRadiusChange(Number(event.target.value))}
                  />
                </label>
              </Accordion>

              <Accordion
                title="배경 이미지 첨부하기"
                badge={
                  backgroundImageDataUrl
                    ? backgroundLocked
                      ? "사진 고정됨"
                      : "첨부됨"
                    : "미설정"
                }
                open={openSections.background}
                onToggle={() => toggleSection("background")}
              >
                <BackgroundImageEditor
                  imageDataUrl={backgroundImageDataUrl}
                  zoom={backgroundZoom}
                  positionX={backgroundPositionX}
                  positionY={backgroundPositionY}
                  brightness={backgroundBrightness}
                  locked={backgroundLocked}
                  onImageChange={onBackgroundImageChange}
                  onZoomChange={onBackgroundZoomChange}
                  onPositionChange={onBackgroundPositionChange}
                  onBrightnessChange={onBackgroundBrightnessChange}
                  onLockedChange={onBackgroundLockChange}
                  onClear={onBackgroundClear}
                />
              </Accordion>

              <Accordion
                title="글씨 크기 & 폰트 설정"
                badge={`${FONT_OPTIONS.find((font) => font.family === fontFamily)?.name ?? "사용자 지정"} · ${fontScale}%`}
                open={openSections.typography}
                onToggle={() => toggleSection("typography")}
              >
                <label>
                  <div className="ux-card-head">
                    <span style={{ fontSize: 15.5, fontWeight: 600 }}>글씨 크기</span>
                    <span className="ux-card-badge">{fontScale}%</span>
                  </div>
                  <input
                    className="ux-slider"
                    type="range"
                    min={85}
                    max={175}
                    value={fontScale}
                    onChange={(event) => onFontScaleChange(Number(event.target.value))}
                  />
                </label>
                <div className="seg-group">
                  {([
                    [95, "작게"],
                    [108, "보통"],
                    [130, "크게"],
                    [155, "최대"],
                  ] as const).map(([scale, label]) => (
                    <button
                      key={scale}
                      type="button"
                      className={`seg-btn${fontScale === scale ? " active" : ""}`}
                      onClick={() => onFontScaleChange(scale)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div
                  className={`font-hover-dropdown${fontPickerOpen ? " open" : ""}`}
                >
                  <button
                    type="button"
                    className="font-dropdown-trigger"
                    aria-expanded={fontPickerOpen}
                    onClick={() => setFontPickerOpen((open) => !open)}
                  >
                    <span style={{ fontSize: 15.5, fontWeight: 600 }}>
                      폰트 설정
                    </span>
                    <span className="font-dropdown-current" style={{ fontWeight: 500 }}>
                      {FONT_OPTIONS.find((font) => font.family === fontFamily)?.name ??
                        "프리텐다드"}{" "}
                      ▾
                    </span>
                  </button>
                  <div className="font-dropdown-panel">
                    <input
                      type="text"
                      className="ux-input"
                      placeholder="폰트 이름 검색..."
                      value={fontSearch}
                      aria-label="폰트 이름 검색"
                      onChange={(event) => setFontSearch(event.target.value)}
                    />
                    <div className="font-list">
                      {FONT_OPTIONS.filter((font) =>
                        font.name.toLowerCase().includes(fontSearch.trim().toLowerCase()),
                      ).map((font) => (
                        <button
                          key={font.name}
                          type="button"
                          className={`font-item${font.family === fontFamily ? " selected" : ""}`}
                          onClick={() => onFontFamilyChange(font.family)}
                        >
                          <span style={{ fontFamily: font.family }}>
                            {font.name}
                          </span>
                          <span
                            style={{
                              fontFamily: font.family,
                              fontSize: 12.5,
                              opacity: 0.65,
                            }}
                          >
                            가나다 ABC
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Accordion>
            </div>
          ) : displayedTab === "widgets" ? (
            <div className="drawer-pane active">
              <div className="ux-card">
                <div className="ux-card-head">
                  <span className="ux-card-title">위젯 표시 및 관리</span>
                </div>
                <p style={{ fontSize: 13, color: "#5d6475", lineHeight: 1.45 }}>
                  홈 대시보드의 위젯을 켜거나 끄고, 크기를 조절할 수 있습니다.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {WIDGET_LABELS.map(({ id, label }) => (
                    <label className="widget-toggle-row" key={id}>
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={widgets[id]}
                        onChange={(event) => onWidgetChange(id, event.target.checked)}
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="ux-card">
                <div className="ux-card-head">
                  <span className="ux-card-title">배치 빠른 정렬</span>
                </div>
                <div className="layout-preset-grid">
                  {([
                    ["grid", "균형 3열 그리드"],
                    ["focus-top", "타이머 집중형"],
                    ["split-2col", "2단 좌우 분할"],
                    ["compact-dock", "하단 컴팩트 독"],
                    ["cascade", "계단식 카드 배치"],
                    ["left-sidebar-stack", "좌측 세로 도킹"],
                    ["right-focus", "우측 핵심 집중형"],
                  ] as const).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      className="layout-preset-btn"
                      onClick={() => onLayoutPreset(preset)}
                    >
                      {label}
                    </button>
                  ))}
                  <button type="button" className="layout-preset-btn" onClick={onResetLayout}>
                    기본 배치 초기화
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}
