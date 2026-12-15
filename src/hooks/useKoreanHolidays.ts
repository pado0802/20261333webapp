import { useEffect, useState } from "react";

type Holiday = { date: string; name: string };
type HolidayMap = Record<string, string>;

const holidayCache = new Map<number, HolidayMap>();
const holidayRequests = new Map<number, Promise<HolidayMap>>();

const NAGER_KOREA_HOLIDAYS_URL =
  "https://date.nager.at/api/v3/PublicHolidays";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeName(name: string) {
  if (name === "새해") return "신정";
  if (name === "Lunar New Year") return "설날";
  if (name.includes("Independence Movement")) return "3·1절";
  if (name.includes("Labour")) return "노동절";
  if (name.includes("Children")) return "어린이날";
  if (name.includes("Buddha")) return "부처님 오신 날";
  if (name.includes("Memorial")) return "현충일";
  if (name.includes("Constitution")) return "제헌절";
  if (name.includes("Liberation")) return "광복절";
  if (name.includes("Chuseok")) return "추석";
  if (name.includes("National Foundation")) return "개천절";
  if (name.includes("Hangul")) return "한글날";
  if (name.includes("Christmas")) return "기독탄신일";
  return name;
}

function addFixedKoreanHolidays(holidays: HolidayMap, year: number) {
  const fixed = [
    ["01-01", "신정"],
    ["03-01", "3·1절"],
    ["05-05", "어린이날"],
    ["06-06", "현충일"],
    ["07-17", "제헌절"],
    ["08-15", "광복절"],
    ["10-03", "개천절"],
    ["10-09", "한글날"],
    ["12-25", "기독탄신일"],
  ] as const;

  for (const [monthDay, name] of fixed) {
    holidays[`${year}-${monthDay}`] = name;
  }
}

function loadHolidays(year: number): Promise<HolidayMap> {
  const cached = holidayCache.get(year);
  if (cached) return Promise.resolve(cached);

  const pending = holidayRequests.get(year);
  if (pending) return pending;

  const request = fetch(`${NAGER_KOREA_HOLIDAYS_URL}/${year}/KR`)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Failed to load Korean holidays: ${response.status}`);
      }

      const result: unknown = await response.json();
      if (!Array.isArray(result)) {
        throw new Error("Korean holidays response was not a list");
      }

      const holidays: HolidayMap = {};

      for (const item of result) {
        if (!isRecord(item) || typeof item.date !== "string") continue;
        const types = item.types;
        if (
          Array.isArray(types) &&
          types.length > 0 &&
          !types.includes("Public")
        ) {
          continue;
        }

        const localName =
          typeof item.localName === "string" ? item.localName : "";
        const name = normalizeName(localName);
        if (name) holidays[item.date] = name;
      }

      addFixedKoreanHolidays(holidays, year);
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
