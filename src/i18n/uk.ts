import { plural } from './format'
import type { Messages } from './messages'

const qubits = (count: number) =>
  plural('uk', count, { one: '# кубіт', few: '# кубіти', many: '# кубітів', other: '# кубіта' })

/** Ukrainian messages; the type makes every key from the English dictionary required. */
export const uk: Messages = {
  app: {
    title: 'Симулятор квантових схем',
    tagline: 'Подивіться, як працює квантовий комп’ютер, крок за кроком.',
  },
  settings: {
    theme: {
      label: 'Тема',
      system: 'Системна',
      light: 'Світла',
      dark: 'Темна',
    },
    language: {
      label: 'Мова',
    },
  },
  panels: {
    examples: 'Приклади',
    circuit: 'Схема',
    state: 'Стан',
    collapse: (panel: string) => `Сховати: ${panel.toLowerCase()}`,
    expand: (panel: string) => `Показати: ${panel.toLowerCase()}`,
  },
  demos: {
    superposition: {
      name: 'Суперпозиція',
      description: 'H переводить кубіт у рівну суперпозицію 0 і 1.',
    },
    interference: {
      name: 'Інтерференція',
      description: 'H, Z, H: два шляхи інтерферують, і кубіт напевно опиняється в 1.',
    },
    bell: {
      name: 'Пара Белла',
      description: 'H і CNOT заплутують два кубіти: можливі лише 00 і 11.',
    },
    ghz: {
      name: 'Стан GHZ',
      description: 'Три заплутані кубіти: усі 0 або всі 1.',
    },
    measuredBell: {
      name: 'Вимірювання пари Белла',
      description: 'Обидва результати випадкові, але завжди збігаються.',
    },
  },
  circuit: {
    label: (count: number, steps: number) =>
      `Схема: ${qubits(count)}, ${plural('uk', steps, { one: '# крок', few: '# кроки', many: '# кроків', other: '# кроку' })}`,
    step: (index: number) => `Крок ${index}`,
    gate: (gate: string, target: string) => `${gate} на ${target}`,
    controlled: (operation: string, controls: string) => `${operation}, керування: ${controls}`,
    swap: (a: string, b: string) => `Обмін ${a} і ${b}`,
    measure: (target: string) => `Вимірювання ${target}`,
    and: ' і ',
  },
  state: {
    probabilities: 'Ймовірності',
    outcome: 'Результат',
    probability: 'Ймовірність',
    running: 'Симуляція…',
    error: (message: string) => `Помилка симуляції: ${message}`,
    summary: (count: number, milliseconds: string) =>
      `${qubits(count)} · пораховано за ${milliseconds} мс`,
    measured: 'Виміряно',
    measureAgain: 'Виміряти ще раз',
    collapsedNote: 'Після вимірювання стан колапсував до виміряного результату.',
  },
  units: {
    qubits,
  },
}
