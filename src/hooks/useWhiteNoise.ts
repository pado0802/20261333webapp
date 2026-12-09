import { useCallback, useEffect, useRef, useState } from "react";

export type WhiteNoiseType = "rain" | "fireplace" | "library";

export function useWhiteNoise() {
  const [activeType, setActiveType] = useState<WhiteNoiseType | null>(null);
  const [volume, setVolume] = useState(45);
  const [error, setError] = useState("");
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stop = useCallback(() => {
    const source = sourceRef.current;
    sourceRef.current = null;
    if (source) {
      source.stop();
      source.disconnect();
    }

    const context = contextRef.current;
    contextRef.current = null;
    gainRef.current = null;
    if (context && context.state !== "closed") {
      void context.close().catch((closeError: unknown) => {
        console.error("Could not close the white-noise audio context.", closeError);
      });
    }
    setActiveType(null);
  }, []);

  const play = useCallback((type: WhiteNoiseType) => {
    if (activeType === type) {
      stop();
      return;
    }
    stop();
    setError("");

    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      const sampleRate = context.sampleRate;
      const sampleCount = sampleRate * 8;
      const buffer = context.createBuffer(2, sampleCount, sampleRate);

      for (let channel = 0; channel < 2; channel += 1) {
        const output = buffer.getChannelData(channel);
        if (type === "rain") {
          fillRainNoise(output, sampleRate, channel);
        } else if (type === "fireplace") {
          fillWindNoise(output, sampleRate, channel);
        } else {
          fillLibraryNoise(output, sampleRate, channel);
        }
      }

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value =
        type === "rain" ? 2300 : type === "fireplace" ? 1900 : 1250;
      const gain = context.createGain();
      gain.gain.value = volume / 100;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.start(0);

      contextRef.current = context;
      sourceRef.current = source;
      gainRef.current = gain;
      setActiveType(type);
    } catch (audioError) {
      if (context && context.state !== "closed") {
        void context.close().catch((closeError: unknown) => {
          console.error("Could not close the failed white-noise audio context.", closeError);
        });
      }
      setError(
        audioError instanceof Error
          ? audioError.message
          : "백색소음을 재생하지 못했습니다.",
      );
    }
  }, [activeType, stop, volume]);

  const changeVolume = useCallback((nextVolume: number) => {
    setVolume(nextVolume);
    if (gainRef.current) gainRef.current.gain.value = nextVolume / 100;
  }, []);

  useEffect(() => {
    return () => {
      const source = sourceRef.current;
      sourceRef.current = null;
      if (source) {
        try {
          source.stop();
        } finally {
          source.disconnect();
        }
      }
      const context = contextRef.current;
      contextRef.current = null;
      if (context && context.state !== "closed") {
        void context.close().catch((closeError: unknown) => {
          console.error("Could not close the white-noise audio context.", closeError);
        });
      }
    };
  }, []);

  return { activeType, volume, error, play, stop, changeVolume };
}

function fillRainNoise(output: Float32Array, sampleRate: number, channel: number) {
  let p0 = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0, p6 = 0;
  let sheetLowPass = 0, sheetHighPass = 0, previousRain = 0;
  let dropRemaining = 0, dropLength = 1, dropPeak = 0, dropLowPass = 0;

  for (let index = 0; index < output.length; index += 1) {
    const white = Math.random() * 2 - 1;
    p0 = 0.99886 * p0 + white * 0.0555179;
    p1 = 0.99332 * p1 + white * 0.0750759;
    p2 = 0.969 * p2 + white * 0.153852;
    p3 = 0.8665 * p3 + white * 0.3104856;
    p4 = 0.55 * p4 + white * 0.5329522;
    p5 = -0.7616 * p5 - white * 0.016898;
    const pink = (p0 + p1 + p2 + p3 + p4 + p5 + p6 + white * 0.5362) * 0.05;
    p6 = white * 0.115926;

    sheetLowPass = sheetLowPass * 0.68 + pink * 0.32;
    sheetHighPass = 0.76 * (sheetHighPass + sheetLowPass - previousRain);
    previousRain = sheetLowPass;
    const steadyRain =
      (sheetLowPass * 0.72 + sheetHighPass * 0.45) *
      (0.9 + 0.1 * Math.sin(index / (sampleRate * 2.7) + channel * 1.3));

    if (dropRemaining <= 0 && Math.random() < 0.0018) {
      dropLength = Math.max(6, Math.floor(sampleRate * (0.003 + Math.random() * 0.009)));
      dropRemaining = dropLength;
      dropPeak = (0.04 + Math.random() * 0.07) * (Math.random() < 0.5 ? 1 : -1);
    }
    let droplet = 0;
    if (dropRemaining > 0) {
      const envelope = Math.pow(dropRemaining / dropLength, 1.4);
      dropLowPass = dropLowPass * 0.58 + (white * dropPeak * envelope) * 0.42;
      droplet = dropLowPass;
      dropRemaining -= 1;
    }

    output[index] = steadyRain + droplet;
  }
}

function fillWindNoise(output: Float32Array, sampleRate: number, channel: number) {
  let p0 = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0, p6 = 0;
  let gustEnvelope = 0.25, gustTarget = 0.25, gustTimer = 0;
  let lowAir = 0, midLowPass = 0, midHighPass = 0, previousMid = 0;
  let flutterLowPass = 0, flutterHighPass = 0, previousFlutter = 0;

  for (let index = 0; index < output.length; index += 1) {
    const white = Math.random() * 2 - 1;
    p0 = 0.99886 * p0 + white * 0.0555179;
    p1 = 0.99332 * p1 + white * 0.0750759;
    p2 = 0.969 * p2 + white * 0.153852;
    p3 = 0.8665 * p3 + white * 0.3104856;
    p4 = 0.55 * p4 + white * 0.5329522;
    p5 = -0.7616 * p5 - white * 0.016898;
    const pink = (p0 + p1 + p2 + p3 + p4 + p5 + p6 + white * 0.5362) * 0.055;
    p6 = white * 0.115926;

    if (gustTimer <= 0) {
      gustTimer = Math.floor(sampleRate * (1.2 + Math.random() * 2.6));
      gustTarget = 0.18 + Math.random() * 0.82;
    }
    gustTimer -= 1;
    gustEnvelope = gustEnvelope * 0.99955 + gustTarget * 0.00045;
    const time = index / sampleRate;
    const slowWave = 0.65 + 0.35 * Math.sin(time * 0.42 + channel * 1.45);
    const strength = Math.max(0.08, Math.min(1.15, gustEnvelope * slowWave));

    lowAir = lowAir * 0.965 + pink * 0.035;
    const deepGust = lowAir * (0.45 + 0.85 * strength);
    midLowPass = midLowPass * 0.78 + pink * 0.22;
    midHighPass = 0.88 * (midHighPass + midLowPass - previousMid);
    previousMid = midLowPass;
    const breezeRush = midHighPass * (0.35 + 1.15 * Math.pow(strength, 1.2));
    flutterLowPass = flutterLowPass * 0.52 + white * 0.48;
    flutterHighPass = 0.82 * (flutterHighPass + flutterLowPass - previousFlutter);
    previousFlutter = flutterLowPass;
    const lightRustle = flutterHighPass * 0.09 * Math.max(0, strength - 0.22);
    output[index] = deepGust + breezeRush + lightRustle;
  }
}

function fillLibraryNoise(output: Float32Array, sampleRate: number, channel: number) {
  let roomSub = 0, roomAirLowPass = 0, roomMidLowPass = 0;
  let roomMidHighPass = 0, previousMid = 0;

  for (let index = 0; index < output.length; index += 1) {
    const white = Math.random() * 2 - 1;
    roomSub = (roomSub + 0.0045 * white) / 1.0045;
    roomAirLowPass = roomAirLowPass * 0.94 + roomSub * 0.06;
    roomMidLowPass = roomMidLowPass * 0.86 + white * 0.14;
    roomMidHighPass = 0.92 * (roomMidHighPass + roomMidLowPass - previousMid);
    previousMid = roomMidLowPass;
    const hallDrift = 0.86 + 0.14 * Math.sin(index / (sampleRate * 5.2) + channel * 1.1);
    output[index] = (roomAirLowPass * 0.34 + roomMidHighPass * 0.075) * hallDrift;
  }
}
