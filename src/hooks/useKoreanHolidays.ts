import { useEffect, useState } from "react";

type Holiday = { date: string; name: string };
type HolidayMap = Record<string, string>;

const holidayCache = new Map<number, HolidayMap>();
const holidayRequests = new Map<number, Promise<HolidayMap>>();

const GOOGLE_KOREA_HOLIDAYS_URL =
  "https://calendar.google.com/calendar/ical/ko.south_korea%23holiday%40group.v.calendar.google.com/public/basic.ics";

function unfoldIcsLines(text: string) {
  return text
    .replace(/\r\n[ \t]/g, "")
    .replace(/\r\n/g, "\n")
    .split("\n");
}

function unescapeIcsText(text: string) {
  return text
    .replace(/\\n/gi, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

function isPublicHolidayName(name: string) {
  if (
    name.includes("이브") ||
    name.includes("식목일") ||
    name.includes("어버이날") ||
    name.includes("스승의날") ||
    name.includes("국군의날") ||
    name.includes("섣달") ||
    name.includes("국민주권")
  ) {
    return false;
  }

  return [
    "신정",
    "새해",
    "설날",
    "삼일절",
    "노동절",
    "어린이날",
    "부처님오신날",
    "현충일",
    "제헌절",
    "광복절",
    "추석",
    "개천절",
    "한글날",
    "기독탄신일",
    "크리스마스",
    "지방선거",
  ].some((keyword) => name.includes(keyword));
}

function normalizeHolidayName(name: string) {
  if (name.includes("새해")) return "신정";
  if (name.includes("삼일절")) return "3·1절";
  if (name.includes("크리스마스")) return "기독탄신일";
  if (name.includes("쉬는 날")) return name.replace("쉬는 날 ", "");
  return name;
}

function parseGoogleKoreaHolidays(text: string, year: number): HolidayMap {
  const holidays: HolidayMap = {};
  let currentDate = "";
  let currentSummary = "";

  for (const line of unfoldIcsLines(text)) {
    if (line === "BEGIN:VEVENT") {
      currentDate = "";
      currentSummary = "";
      continue;
    }
    if (line === "END:VEVENT") {
      if (
        currentDate.startsWith(`${year}-`) &&
        currentSummary &&
        isPublicHolidayName(currentSummary)
      ) {
        holidays[currentDate] = normalizeHolidayName(currentSummary);
      }
      continue;
    }
    if (line.startsWith("DTSTART")) {
      const rawDate = line.split(":").at(-1)?.trim();
      if (/^\d{8}$/.test(rawDate ?? "")) {
        currentDate =
          `${rawDate!.slice(0, 4)}-${rawDate!.slice(4, 6)}-${rawDate!.slice(6, 8)}`;
      }
    }
    if (line.startsWith("SUMMARY")) {
      currentSummary = unescapeIcsText(line.split(":").slice(1).join(":"));
    }
  }

  return holidays;
}

function loadHolidays(year: number): Promise<HolidayMap> {
  const cached = holidayCache.get(year);
  if (cached) return Promise.resolve(cached);

  const pending = holidayRequests.get(year);
  if (pending) return pending;

  const request = fetch(GOOGLE_KOREA_HOLIDAYS_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Failed to load Korean holidays: ${response.status}`);
      }
      const holidays = parseGoogleKoreaHolidays(await response.text(), year);
      if (Object.keys(holidays).length === 0) {
        throw new Error("Korean holidays response was empty");
      }
      holidayCache.set(year, holidays);
      return holidays;
    })
    .catch((error: unknown) => {
      holidayRequests.delete(year);
      throw error;
    });

  holidayRequests.set(year, request);
  return request;
}

export function useKoreanHolidays(year: number): HolidayMap {
  const [holidays, setHolidays] = useState<HolidayMap>({});

  useEffect(() => {
    let active = true;
    setHolidays({});
    void loadHolidays(year)
      .then((result) => {
        if (active) setHolidays(result);
      })
      .catch((error: unknown) => {
        if (active) console.error("Failed to load Korean holidays.", error);
      });

    return () => {
      active = false;
    };
  }, [year]);

  return holidays;
}

export type { Holiday };
