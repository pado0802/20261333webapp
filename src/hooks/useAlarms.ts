import { useCallback, useEffect, useRef, useState } from "react";

export type AlarmRepeat = "once" | "daily";
export type AlarmSound =
  | "siren"
  | "horn"
  | "laser"
  | "schoolbell"
  | `custom-sound-${number}`;

export type CustomAlarmSound = {
  id: `custom-sound-${number}`;
  name: string;
  dataUrl: string;
};

export type Alarm = {
  id: string;
  time: string;
  repeat: AlarmRepeat;
  label: string;
  enabled: boolean;
};

const LOCAL_ALARM_SOUNDS_KEY = "delog_local_alarm_sounds_v1";

function isCustomAlarmSound(value: unknown): value is CustomAlarmSound {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    /^custom-sound-\d+$/.test(value.id) &&
    "name" in value &&
    typeof value.name === "string" &&
    "dataUrl" in value &&
    typeof value.dataUrl === "string"
  );
}

function getKoreaClock(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    minuteKey: `${values.year}-${values.month}-${values.day}_${values.hour}:${values.minute}`,
    time: `${values.hour}:${values.minute}`,
  };
}

export function useAlarms() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [selectedSound, setSelectedSound] = useState<AlarmSound>("siren");
  const [customSounds, setCustomSounds] = useState<CustomAlarmSound[]>([]);
  const [ringingLabel, setRingingLabel] = useState("");
  const [error, setError] = useState("");
  const audioContextRef = useRef<AudioContext | null>(null);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastTriggeredMinuteRef = useRef("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCAL_ALARM_SOUNDS_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed) || !parsed.every(isCustomAlarmSound)) {
        throw new Error("Saved custom alarm sounds have an invalid format.");
      }
      setCustomSounds(parsed);
    } catch (loadError) {
      console.error("Could not load custom alarm sounds.", loadError);
      setError("저장된 알람음을 불러오지 못했습니다.");
    }
  }, []);

  const stop = useCallback(() => {
    const context = audioContextRef.current;
    audioContextRef.current = null;
    const customAudio = customAudioRef.current;
    customAudioRef.current = null;
    setRingingLabel("");
    if (customAudio) {
      customAudio.pause();
      customAudio.currentTime = 0;
    }
    if (context && context.state !== "closed") {
      void context.close().catch((closeError: unknown) => {
        console.error("Could not close the alarm audio context.", closeError);
      });
    }
  }, []);

  const play = useCallback((sound: AlarmSound) => {
    stop();
    setError("");

    const customSound = customSounds.find((item) => item.id === sound);
    if (customSound) {
      const audio = new Audio(customSound.dataUrl);
      customAudioRef.current = audio;
      void audio.play().catch((audioError: unknown) => {
        if (customAudioRef.current !== audio) return;
        customAudioRef.current = null;
        setError(
          audioError instanceof Error
            ? audioError.message
            : "알람 소리를 재생하지 못했습니다.",
        );
      });
      return;
    }
    if (sound.startsWith("custom-sound-")) {
      setError("선택한 사용자 알람음을 찾을 수 없습니다.");
      return;
    }

    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      audioContextRef.current = context;
      const startAt = context.currentTime;
      const tone = (
        frequency: number,
        offset: number,
        duration: number,
        type: OscillatorType,
        volume: number,
      ) => {
        const oscillator = context!.createOscillator();
        const gain = context!.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, startAt + offset);
        gain.gain.setValueAtTime(volume, startAt + offset);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          startAt + offset + duration,
        );
        oscillator.connect(gain);
        gain.connect(context!.destination);
        oscillator.start(startAt + offset);
        oscillator.stop(startAt + offset + duration);
      };

      if (sound === "horn") {
        [0, 0.36, 0.72].forEach((offset) => {
          tone(440, offset, 0.28, "sawtooth", 0.34);
          tone(554.37, offset, 0.28, "sawtooth", 0.34);
        });
      } else if (sound === "laser") {
        [0, 0.11, 0.22, 0.33, 0.55, 0.66, 0.77, 0.88].forEach((offset) => {
          tone(1960, offset, 0.08, "square", 0.32);
        });
      } else if (sound === "schoolbell") {
        [0, 0.22, 0.44, 0.66, 0.88].forEach((offset) => {
          tone(1046.5, offset, 0.2, "sawtooth", 0.3);
          tone(1567.98, offset, 0.2, "square", 0.24);
        });
      } else {
        for (let index = 0; index < 3; index += 1) {
          const offset = index * 0.45;
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = "sawtooth";
          oscillator.frequency.setValueAtTime(780, startAt + offset);
          oscillator.frequency.linearRampToValueAtTime(
            1680,
            startAt + offset + 0.22,
          );
          oscillator.frequency.linearRampToValueAtTime(
            780,
            startAt + offset + 0.42,
          );
          gain.gain.setValueAtTime(0.36, startAt + offset);
          gain.gain.exponentialRampToValueAtTime(
            0.01,
            startAt + offset + 0.43,
          );
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(startAt + offset);
          oscillator.stop(startAt + offset + 0.44);
        }
      }
    } catch (audioError) {
      if (context && context.state !== "closed") {
        void context.close().catch((closeError: unknown) => {
          console.error("Could not close the failed alarm audio context.", closeError);
        });
      }
      audioContextRef.current = null;
      setError(
        audioError instanceof Error
          ? audioError.message
          : "알람 소리를 재생하지 못했습니다.",
      );
    }
  }, [customSounds, stop]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const clock = getKoreaClock(new Date());
      if (clock.minuteKey === lastTriggeredMinuteRef.current) return;

      const matchingAlarms = alarms.filter(
        (alarm) => alarm.enabled && alarm.time === clock.time,
      );
      if (matchingAlarms.length === 0) return;

      lastTriggeredMinuteRef.current = clock.minuteKey;
      play(selectedSound);
      setRingingLabel(
        matchingAlarms
          .map((alarm) =>
            alarm.label ? `${alarm.time} · ${alarm.label}` : `${alarm.time} 알람`,
          )
          .join(", "),
      );
      setAlarms((current) =>
        current.map((alarm) =>
          alarm.repeat === "once" && matchingAlarms.some((match) => match.id === alarm.id)
            ? { ...alarm, enabled: false }
            : alarm,
        ),
      );
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [alarms, play, selectedSound]);

  useEffect(() => stop, [stop]);

  const add = useCallback((time: string, repeat: AlarmRepeat, label: string) => {
    setAlarms((current) => [
      ...current,
      {
        id: `alarm-${Date.now()}`,
        time,
        repeat,
        label: label.trim(),
        enabled: true,
      },
    ]);
  }, []);

  const toggle = useCallback((id: string, enabled: boolean) => {
    setAlarms((current) =>
      current.map((alarm) => (alarm.id === id ? { ...alarm, enabled } : alarm)),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setAlarms((current) => current.filter((alarm) => alarm.id !== id));
  }, []);

  const addCustomSound = useCallback((sound: CustomAlarmSound) => {
    const nextSounds = [...customSounds, sound];
    try {
      window.localStorage.setItem(
        LOCAL_ALARM_SOUNDS_KEY,
        JSON.stringify(nextSounds),
      );
    } catch (saveError) {
      console.error("Could not save custom alarm sounds.", saveError);
      setError("브라우저 저장 공간이 부족해 오디오를 저장하지 못했습니다.");
      return;
    }
    setCustomSounds(nextSounds);
    setSelectedSound(sound.id);
    setError("");
  }, [customSounds]);

  const removeCustomSound = useCallback((id: CustomAlarmSound["id"]) => {
    const nextSounds = customSounds.filter((sound) => sound.id !== id);
    try {
      window.localStorage.setItem(
        LOCAL_ALARM_SOUNDS_KEY,
        JSON.stringify(nextSounds),
      );
    } catch (saveError) {
      console.error("Could not save custom alarm sounds.", saveError);
      setError("브라우저 저장 공간이 부족해 오디오를 삭제하지 못했습니다.");
      return;
    }
    setCustomSounds(nextSounds);
    if (selectedSound === id) setSelectedSound("siren");
    setError("");
  }, [customSounds, selectedSound]);

  const replace = useCallback(
    (nextAlarms: Alarm[], nextSound: AlarmSound) => {
      stop();
      setAlarms(nextAlarms);
      setSelectedSound(nextSound);
      lastTriggeredMinuteRef.current = "";
    },
    [stop],
  );

  return {
    alarms,
    selectedSound,
    customSounds,
    ringingLabel,
    error,
    add,
    toggle,
    remove,
    addCustomSound,
    removeCustomSound,
    replace,
    selectSound: setSelectedSound,
    play,
    stop,
  };
}
