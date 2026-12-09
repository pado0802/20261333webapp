const DATABASE_NAME = "de-log-browser-data";
const DATABASE_VERSION = 1;
const STORE_NAME = "app-state";
const STATE_KEY = "latest";

type StoredState = {
  key: string;
  value: unknown;
};

let database: IDBDatabase | null = null;
let openingDatabase: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (database) return Promise.resolve(database);
  if (openingDatabase) return openingDatabase;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("이 브라우저는 IndexedDB 저장 기능을 지원하지 않습니다."),
    );
  }

  openingDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const openedDatabase = request.result;
      if (!openedDatabase.objectStoreNames.contains(STORE_NAME)) {
        openedDatabase.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => {
      database = request.result;
      database.onversionchange = () => {
        database?.close();
        database = null;
        openingDatabase = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      openingDatabase = null;
      reject(request.error ?? new Error("브라우저 저장소를 열지 못했습니다."));
    };
    request.onblocked = () => {
      openingDatabase = null;
      reject(new Error("다른 탭에서 저장소를 사용 중이라 열지 못했습니다."));
    };
  });
  return openingDatabase;
}

export async function readBrowserState(): Promise<unknown | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(STATE_KEY);
    request.onsuccess = () => {
      const result = request.result as StoredState | undefined;
      resolve(result?.value ?? null);
    };
    request.onerror = () =>
      reject(request.error ?? new Error("브라우저 저장 데이터를 읽지 못했습니다."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("브라우저 저장 데이터 읽기가 취소되었습니다."));
  });
}

export async function writeBrowserState(value: unknown): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put({ key: STATE_KEY, value });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("브라우저에 데이터를 저장하지 못했습니다."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("브라우저 데이터 저장이 취소되었습니다."));
  });
}
