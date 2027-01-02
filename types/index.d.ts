export type Palette = 'classic' | 'dusk' | 'neon'
export interface Piece {
  id: string; name: string; desc: string; tags: string[]
  size: [number, number]; origin: [number, number]; duration: number; fps?: number; loop?: boolean
  scene?: string | null; cast: { default: string; rigs: string[] } | null
}
export interface Character { id: string; name: string; species: string; rig: 'S' | 'M' | 'L' | 'blob' | 'XL'; blurb: string; k: number }
export interface PlayOptions { cast?: string; palette?: Palette; speed?: number; loop?: boolean; scale?: number | 'auto'; bg?: 'scene' | 'none'; autoplay?: boolean }
export interface Controller {
  readonly piece: Piece; readonly time: number; readonly cast: string | undefined; readonly playing: boolean
  casts(): string[]; play(): Controller; pause(): Controller; toggle(): Controller; seek(t: number): Controller; step(n?: number): Controller
  setCast(id: string): Controller; setPalette(p: Palette): Controller; setSpeed(s: number): Controller; setLoop(l: boolean): Controller
  setBackground(b: 'scene' | 'none'): Controller; setPiece(p: string | Piece): Controller; destroy(): void
}
export function play(target: Element | string, piece: string | Piece, opts?: PlayOptions): Controller
export const PIECES: Piece[]
export const pieces: Record<string, Piece>
export const CAST: Character[]
export const PALETTES: Palette[]
export const CATEGORIES: { id: string; name: string; cast?: boolean }[]
export function categoryOf(id: string): string
export function compatible(piece: Piece): string[]
export interface SpriteSheet { width: number; height: number; rgba: Uint8ClampedArray; json: unknown; png(): Promise<Blob> }
export function toGif(piece: string | Piece, opts?: { cast?: string; palette?: Palette; fps?: number; bg?: 'scene' | 'none'; scale?: number }): Uint8Array
export function toSpriteSheet(piece: string | Piece, opts?: { cast?: string; palette?: Palette; fps?: number; bg?: 'scene' | 'none'; columns?: number }): SpriteSheet
