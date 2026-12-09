import { plural } from './format'
import type { Messages } from './messages'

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
  units: {
    qubits: (count: number) =>
      plural('uk', count, {
        one: '# кубіт',
        few: '# кубіти',
        many: '# кубітів',
        other: '# кубіта',
      }),
  },
}
