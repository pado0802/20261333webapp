import type { Sticker } from "../types";

function sticker(id: string, name: string, content: string): Sticker {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${content}</svg>`;
  return {
    id: `preset-${id}`,
    name,
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}

export const DEFAULT_STICKERS: Sticker[] = [
  sticker("star", "별", '<polygon points="60,12 74,44 108,48 82,70 90,104 60,86 30,104 38,70 12,48 46,44" fill="#ffe066" stroke="#111318" stroke-width="4" stroke-linejoin="round"/>'),
  sticker("heart", "하트", '<path d="M60 102 C60 102 16 72 16 40 C16 24 30 14 44 14 C52 14 58 19 60 25 C62 19 68 14 76 14 C90 14 104 24 104 40 C104 72 60 102 60 102 Z" fill="#ff8787" stroke="#111318" stroke-width="4" stroke-linejoin="round"/>'),
  sticker("cloud", "구름", '<path d="M32 88 H88 A20 20 0 0 0 92 48 A26 26 0 0 0 42 42 A18 18 0 0 0 32 88 Z" fill="#d0ebff" stroke="#111318" stroke-width="4" stroke-linejoin="round"/>'),
  sticker("sparkle", "반짝이", '<path d="M60 12 Q64 56 108 60 Q64 64 60 108 Q56 64 12 60 Q56 56 60 12 Z" fill="#e5dbff" stroke="#111318" stroke-width="4" stroke-linejoin="round"/>'),
  sticker("clover", "네잎클로버", '<g fill="#8ce99a" stroke="#111318" stroke-width="4" stroke-linejoin="round"><circle cx="45" cy="45" r="20"/><circle cx="75" cy="45" r="20"/><circle cx="45" cy="75" r="20"/><circle cx="75" cy="75" r="20"/><path d="M60 76 Q65 98 80 108" fill="none" stroke-linecap="round"/></g>'),
  sticker("ribbon", "파스텔 리본", '<g fill="#fcc2d7" stroke="#111318" stroke-width="4" stroke-linejoin="round"><path d="M56 56 L18 30 Q10 60 18 90 L56 64 Z"/><path d="M64 56 L102 30 Q110 60 102 90 L64 64 Z"/><rect x="50" y="48" width="20" height="24" rx="7" fill="#ffdeeb"/></g>'),
  sticker("coffee", "커피컵", '<g stroke="#111318" stroke-width="4" stroke-linejoin="round"><path d="M86 52 H98 A12 12 0 0 1 98 76 H86" fill="none"/><path d="M26 44 H86 V74 A26 26 0 0 1 34 74 V44 Z" fill="#fff3bf"/><path d="M44 28 Q40 20 46 14 M62 28 Q58 20 64 14" fill="none" stroke-linecap="round"/></g>'),
  sticker("cat", "고양이", '<g stroke="#111318" stroke-width="4" stroke-linejoin="round"><path d="M26 52 L22 20 L48 36 Q60 33 72 36 L98 20 L94 52 Q102 68 94 86 Q78 102 60 102 Q42 102 26 86 Q18 68 26 52 Z" fill="#f8f9fa"/><circle cx="46" cy="64" r="4" fill="#111318"/><circle cx="74" cy="64" r="4" fill="#111318"/><path d="M55 74 Q60 79 65 74" fill="none" stroke-linecap="round"/></g>'),
];
