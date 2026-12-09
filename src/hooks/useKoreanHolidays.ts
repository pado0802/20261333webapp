import { useEffect, useState } from "react";

type Holiday = { date: string; name: string };
type HolidayMap = Record<string, string>;

const holidayCache = new Map<number, HolidayMap>();
const holidayRequests = new Map<number, Promise<HolidayMap>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function loadHolidays(year: number): Promise<HolidayMap> {
  const cached = holidayCache.get(year);
  if (cached) return Promise.resolve(cached);

  const pending = holidayRequests.get(year);
  if (pending) return pending;

  const request = fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/KR`)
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
        const name =
          typeof item.localName === "string"
            ? item.localName
            : typeof item.name === "string"
              ? item.name
              : "";
        if (name) holidays[item.date] = name;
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
