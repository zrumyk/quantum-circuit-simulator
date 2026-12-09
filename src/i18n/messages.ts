import { en } from './en'
import type { Language } from './format'
import { uk } from './uk'

/** Turns string literals into `string`, keeping functions and nesting, so translations type-check. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : { readonly [K in keyof T]: Widen<T[K]> }

export type Messages = Widen<typeof en>

export const DICTIONARIES: Readonly<Record<Language, Messages>> = { en, uk }
