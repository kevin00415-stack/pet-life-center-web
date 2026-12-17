export const BLANK_CODEPOINTS: number[]
export function isBlankText(v: unknown): boolean
export const nonBlankSql: (x: string) => string
export const STRICT_UTC_RE: RegExp
export function strictUtc(value: unknown): number | null
export const timeOkSql: (x: string) => string
export const timeNormSql: (x: string) => string
export const NOW_SQL: string
export const COORD_SOURCES: string[]
export const TAIWAN: { latMin: number; latMax: number; lngMin: number; lngMax: number }
export const coordsNullSql: (p: string) => string
export const coordsFullSql: (p: string, now: string) => string
export const coordsOkSql: (p: string, now: string) => string
export const publicConditions: (p: string, now: string) => string
export const publishGate: (p: string, now: string) => string
