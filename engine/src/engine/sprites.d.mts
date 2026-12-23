export const CANVAS: { width: number; height: number; top: number; feet: number };
export function picturePath(name: string): string;
export function spriteName(who: string, outfit: string, face: string): string;
export function spriteFor(who: string, outfit: string, face: string, made: (name: string) => boolean, defaults?: { outfit: string; face: string }): string | null;
export const STAGING: { body: number; gap: number; apart: number; span: number };
export function spotsFor(people: number | { size: number; apart?: boolean }[], aspect?: number, span?: number): number[];
export const CLOSE_UP: { figure: number };
export function fitCloseUp(m: { top: number; feet: number; middle: number }, body?: number): { scale: number; x: number; y: number; bottom: number };
export function placeFor(size: number, floor: number, figure?: number): { top: number; height: number };
export function tintFor(rgb: [number, number, number], strength?: number): number[];
export function layered<T extends { x: number; front?: boolean }>(list: T[]): (T & { depth: number; casters: T[] })[];
export const SPRITE_SHADOW: { shift: number; drop: number; blur: number; opacity: number };
export const SPRITE_EXIT: { out: number; distance: number; wait: number; ms: number; in: number; clear: number };
export function mirrored(x: number, look?: "left" | "right" | "auto"): boolean;
export function attend(people: { who: string; x: number; look?: "left" | "right"; pair?: string; before?: { at: string | null; flip: boolean } }[],
  talk?: { speaking?: string; named?: string[]; heard?: string[]; arrived?: string[] }): { at: string | null; flip: boolean }[];
export function calledByName(text: string, people: { who: string; name: string; also?: string[] }[]): string[];
export const ITEM: { top: number; tall: number; least: number; gap: number; wide: number; each: number; edge: number; behind: number };
export function itemSpot(holder: number | null, facing: "left" | "right" | null, people: { x: number; top: number; size: number }[], count?: number): { x: number; y: number; width: number; height: number };
export const ITEM_GIVEN: { x: number; y: number; width: number; height: number };
export function handSpot(cue: { x: number; top: number; height: number; flip: boolean }, hand: [number, number], hold: { tall: number; grip: number }, aspect?: number): { x: number; y: number; width: number; height: number };
export const SPRITE_FIT: { float: number; sink: number };
export function fitSprite(name: string, m: { top: number; feet: number; middle: number },
  anchors?: Record<string, { size: number; anchor: [number, number]; height: number }>): { scale: number; x: number; y: number; anchored: boolean };
