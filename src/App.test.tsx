import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { useSettings } from './state/settings'

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ theme: 'system', language: 'en' })
  document.documentElement.className = ''
})

describe('App', () => {
  it('renders the translated title and keeps <html> in sync', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Quantum Circuit Simulator' }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Quantum Circuit Simulator')
    expect(document.documentElement.lang).toBe('en')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'uk')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Симулятор квантових схем' }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Симулятор квантових схем')
    expect(document.documentElement.lang).toBe('uk')
    expect(screen.getByRole('combobox', { name: 'Мова' })).toHaveValue('uk')
  })

  it('switches the theme with the radio group, including from the keyboard', async () => {
    const user = userEvent.setup()
    render(<App />)
    const group = screen.getByRole('group', { name: 'Theme' })
    expect(group).toBeInTheDocument()

    const dark = screen.getByRole('radio', { name: 'Dark' })
    await user.click(dark)
    expect(document.documentElement).toHaveClass('dark')

    // In jsdom (no layout) a click leaves focus on a panel element instead of the radio, so focus
    // it explicitly to test keyboard navigation; real browsers were checked by hand.
    dark.focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    expect(document.documentElement).not.toHaveClass('dark')
    expect(document.documentElement).not.toHaveClass('light')

    await user.click(screen.getByRole('radio', { name: 'Light' }))
    expect(document.documentElement).toHaveClass('light')
    expect(useSettings.getState().theme).toBe('light')
  })
})
