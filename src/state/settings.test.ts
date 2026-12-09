import { beforeEach, describe, expect, it } from 'vitest'
import { defaultSettings, SETTINGS_STORAGE_KEY, useSettings } from './settings'

beforeEach(() => {
  localStorage.clear()
  useSettings.setState(defaultSettings())
})

describe('settings store', () => {
  it('starts with the system theme', () => {
    expect(useSettings.getState().theme).toBe('system')
  })

  it('persists changes to localStorage', () => {
    useSettings.getState().setTheme('dark')
    useSettings.getState().setLanguage('uk')
    const stored = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')
    expect(stored.state).toEqual({ theme: 'dark', language: 'uk' })
  })

  it('restores valid values and ignores unknown ones', async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { theme: 'light', language: 'xx' }, version: 1 }),
    )
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().theme).toBe('light')
    expect(useSettings.getState().language).toBe(defaultSettings().language)

    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { theme: '<script>', language: 'uk' }, version: 1 }),
    )
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().theme).toBe('light')
    expect(useSettings.getState().language).toBe('uk')
  })
})
