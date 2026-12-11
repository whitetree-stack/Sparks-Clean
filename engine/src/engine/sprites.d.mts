export const CANVAS: { width: number; height: number; top: number; feet: number };
export function spriteName(who: string, outfit: string, face: string): string;
export function spriteFor(who: string, outfit: string, face: string, made: (name: string) => boolean, defaults?: { outfit: string; face: string }): string | null;
export function spotsFor(n: number): number[];
export function placeFor(size: number, floor: number): { top: number; height: number };
export function tintFor(rgb: [number, number, number], strength?: number): number[];
export function layered<T extends { x: number }>(list: T[]): (T & { depth: number; casters: T[] })[];
export const SPRITE_SHADOW: { shift: number; drop: number; blur: number; opacity: number };
export const SPRITE_EXIT: { ms: number; distance: number };
export function mirrored(x: number, look?: "left" | "right" | "auto"): boolean;
export const SPRITE_FIT: { float: number; sink: number };
export function fitSprite(name: string, m: { top: number; feet: number; middle: number },
  anchors?: Record<string, { size: number; anchor: [number, number]; height: number }>): { scale: number; x: number; y: number; anchored: boolean };
