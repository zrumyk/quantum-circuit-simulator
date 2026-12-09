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
    gates: 'Гейти',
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
    initialState: 'Початковий стан',
    afterStep: (step: number) => `Після кроку ${step}`,
    topOutcomes: (shown: number, total: number) =>
      `Показано ${shown} найімовірніших із ${total} результатів.`,
    truncated: 'Для великого регістра наведено лише найімовірніші результати.',
    measured: 'Виміряно',
    measureAgain: 'Виміряти ще раз',
    collapsedNote: 'Після вимірювання стан колапсував до виміряного результату.',
  },
  palette: {
    title: 'Гейти',
    hint: 'Перетягніть гейт на схему або виберіть клітинку й клацніть гейт.',
    groups: {
      basic: 'Базові',
      phase: 'Фазові',
      rotation: 'Повороти',
      multi: 'Багатокубітні',
      measurement: 'Вимірювання',
    },
    shortcut: (key: string) => `Клавіша: ${key}`,
    removeHint: 'Відпустіть тут, щоб видалити',
  },
  gates: {
    I: { name: 'Тотожний', description: 'Нічого не робить.' },
    H: {
      name: 'Адамара',
      description: 'Перетворює |0⟩ і |1⟩ на рівні суперпозиції; двічі поспіль скасовує себе.',
    },
    X: { name: 'Паулі X (NOT)', description: 'Міняє місцями |0⟩ і |1⟩: пів оберту навколо осі X.' },
    Y: { name: 'Паулі Y', description: 'Перевертає біт і фазу: пів оберту навколо осі Y.' },
    Z: { name: 'Паулі Z', description: 'Змінює знак |1⟩: пів оберту навколо осі Z.' },
    SX: { name: '√X', description: 'Корінь з NOT: чверть оберту навколо осі X.' },
    SXdg: { name: '√X†', description: 'Обернений до √X.' },
    S: { name: 'S', description: 'Множить |1⟩ на i: чверть оберту навколо осі Z.' },
    Sdg: { name: 'S†', description: 'Обернений до S: множить |1⟩ на −i.' },
    T: { name: 'T', description: 'Множить |1⟩ на e^(iπ/4): восьма оберту навколо осі Z.' },
    Tdg: { name: 'T†', description: 'Обернений до T.' },
    RX: { name: 'Rx(θ)', description: 'Повертає кубіт на кут θ навколо осі X.' },
    RY: { name: 'Ry(θ)', description: 'Повертає кубіт на кут θ навколо осі Y.' },
    RZ: { name: 'Rz(θ)', description: 'Повертає кубіт на кут θ навколо осі Z.' },
    P: { name: 'Фаза P(φ)', description: 'Множить |1⟩ на e^(iφ).' },
    U: { name: 'U(θ, φ, λ)', description: 'Будь-який однокубітний гейт, заданий трьома кутами.' },
    control: {
      name: 'Керування',
      description: 'Киньте в колонку з гейтом: гейт діятиме лише тоді, коли цей кубіт дорівнює 1.',
    },
    cnot: { name: 'CNOT', description: 'Перевертає цільовий кубіт, коли керувальний дорівнює 1.' },
    cz: { name: 'CZ', description: 'Змінює знак, коли обидва кубіти дорівнюють 1.' },
    swap: { name: 'SWAP', description: 'Обмінює стани двох кубітів.' },
    toffoli: {
      name: 'Тоффолі (CCX)',
      description: 'Перевертає цільовий кубіт, коли обидва керувальні дорівнюють 1.',
    },
    measure: {
      name: 'Вимірювання',
      description: 'Зчитує кубіт як 0 або 1; його стан колапсує до результату.',
    },
  },
  editor: {
    grid: 'Редактор схеми',
    cell: (qubit: string, step: number, content: string) => `${qubit}, крок ${step}: ${content}`,
    empty: 'порожньо',
    crossedBy: (operation: string) => `через клітинку проходить ${operation}`,
    cannotPlace: 'Сюди поставити не можна',
    position: (qubit: string, step: number) => `${qubit}, крок ${step}`,
    announce: {
      picked: (item: string) => `Узято: ${item}.`,
      over: (position: string) => `Над клітинкою ${position}.`,
      overRemove: 'Над палітрою: відпустіть, щоб видалити.',
      placed: (item: string, position: string) => `${item}: поставлено в ${position}.`,
      removed: (item: string) => `${item}: видалено.`,
      notPlaced: (item: string) => `${item}: сюди поставити не можна.`,
      moved: (item: string, position: string) => `${item}: переміщено в ${position}.`,
      notPossible: 'Тут це неможливо.',
      cancelled: 'Перетягування скасовано.',
    },
    toolbar: {
      label: 'Інструменти схеми',
      undo: 'Скасувати',
      redo: 'Повторити',
      addQubit: 'Додати кубіт',
      removeQubit: (qubit: string) => `Видалити ${qubit}`,
      insertStep: 'Вставити крок',
      deleteStep: 'Видалити крок',
      clear: 'Очистити схему',
      shortcut: (keys: string) => `(${keys})`,
    },
    inspector: {
      label: 'Вибраний гейт',
      none: 'Виберіть гейт на схемі, щоб змінити його.',
      emptyCell: (position: string) => `${position}: порожньо.`,
      params: { theta: 'θ', phi: 'φ', lambda: 'λ' },
      angleHelp: 'Кут у радіанах: π/2, 3pi/4, 0.5 або 90°',
      invalidAngle: 'Це не кут. Спробуйте π/2, 0.5 або 90°.',
      presets: (param: string) => `Швидкі значення для ${param}`,
      negate: 'Змінити знак',
      removeGate: 'Видалити гейт',
      removeControl: (qubit: string) => `Прибрати керування на ${qubit}`,
    },
    keys: {
      title: 'Клавіатурні скорочення',
      items: [
        ['Стрілки', 'вибрати клітинку'],
        ['H, X, Y, Z, S, T, …', 'вставити гейт (див. підказки палітри)'],
        ['Enter', 'змінити кут вибраного гейта'],
        ['Delete', 'видалити гейт або керування'],
        ['Alt + стрілки', 'перемістити гейт'],
        ['Insert / Shift + Delete', 'вставити або видалити крок'],
        ['Ctrl + Z / Ctrl + Y', 'скасувати / повторити'],
        ['+ / − / 0', 'наблизити / віддалити / умістити (або Ctrl + коліщатко, щипок)'],
      ],
    },
    instructions:
      'Стрілки переміщують між клітинками. Натисніть клавішу гейта або клацніть гейт у палітрі, щоб вставити його у вибрану клітинку.',
  },
  player: {
    label: 'Програвач',
    play: 'Відтворити',
    pause: 'Пауза',
    back: 'Крок назад',
    forward: 'Крок уперед',
    speed: 'Швидкість',
    timeline: 'Крок',
    position: (step: number, total: number) =>
      step === 0 ? `Початок (кроків: ${total})` : `Крок ${step} з ${total}`,
    keys: 'Клавіші: K відтворення/пауза, J і L крок назад і вперед',
    captions: 'Підписи',
  },
  caption: {
    initial: 'Початок: усі кубіти в стані |0⟩.',
    empty: 'На цьому кроці нічого не відбувається.',
    step: (operations: string, effect: string) => `${operations}: ${effect}.`,
    measure: 'Вимірювання',
    measured: (results: string) => `виміряно ${results}`,
    entangled: (names: string, count: number) =>
      count === 1 ? `${names} тепер заплутаний з іншими кубітами` : `${names} тепер заплутані`,
    disentangled: (names: string, count: number) =>
      count === 1 ? `${names} більше не заплутаний` : `${names} більше не заплутані`,
    superposition: (names: string, count: number) =>
      count === 1 ? `${names} тепер у суперпозиції 0 і 1` : `${names} тепер у суперпозиціях 0 і 1`,
    definite: (qubit: string, value: number) => `${qubit} тепер точно ${value}`,
    phase: 'змінюється лише фаза, ймовірності ті самі',
    probabilities: 'ймовірності змінюються',
    unchanged: 'стан не змінюється',
  },
  amplitudes: {
    title: 'Амплітуди',
    view: 'Показувати амплітуди як',
    circles: 'Кола',
    bars: 'Стовпчики',
    circlesHint: 'Зафарбована площа: ймовірність. Стрілка й колір: фаза.',
    barsHint: 'Висота: ймовірність. Колір: фаза.',
    state: 'Стан',
    amplitude: 'Амплітуда',
    phase: 'Фаза',
    legend: 'Кольори фази, від 0 до 2π',
    more: (count: number) =>
      plural('uk', count, {
        one: 'ще # стан із меншою амплітудою',
        few: 'ще # стани з меншими амплітудами',
        many: 'ще # станів з меншими амплітудами',
        other: 'ще # стану з меншими амплітудами',
      }),
    truncated: 'Для цього великого регістру показано лише найбільші амплітуди.',
  },
  math: {
    title: 'Математика',
    operations: 'Операції цього кроку',
    initial: 'Початковий стан: операцій ще немає.',
    empty: 'У цьому кроці немає операцій.',
    matrix: (operation: string) => `Матриця ${operation}`,
    controlled: (controls: string) => `Діє лише на ту частину стану, де ${controls} = 1.`,
    swap: 'У базисі |00⟩, |01⟩, |10⟩, |11⟩ двох кубітів.',
    measure: (qubit: string) =>
      `Проєктивне вимірювання ${qubit}: P(0) = ⟨ψ|Π₀|ψ⟩, де Π₀ = |0⟩⟨0|, після чого стан нормується.`,
    state: 'Стан',
    ket: (terms: string) => `|ψ⟩ = ${terms}`,
    moreTerms: (count: number) =>
      plural('uk', count, {
        one: '+ ще # доданок',
        few: '+ ще # доданки',
        many: '+ ще # доданків',
        other: '+ ще # доданка',
      }),
    qubits: 'По кубітах',
    qubit: 'Кубіт',
    length: '|r|',
    lengthHint:
      'Вектор Блоха (x, y, z). Довжина |r| менша за 1 означає, що кубіт заплутаний з іншими: власного стану він не має.',
  },
  bloch: {
    title: 'Сфери Блоха',
    choose: 'Кубіт у 3D',
    vector: (qubit: string, x: string, y: string, z: string, length: string) =>
      `Вектор Блоха ${qubit}: x ${x}, y ${y}, z ${z}, довжина ${length}`,
    turn: 'Перетягніть або натискайте стрілки, щоб повернути сферу.',
    shortHint:
      'Коротша стрілка означає, що кубіт заплутаний з іншими; у центрі власного напрямку він не має.',
  },
  zoom: {
    label: 'Масштаб',
    in: 'Наблизити',
    out: 'Віддалити',
    fit: 'Умістити',
    reset: 'Повернути 100 %',
    level: (level: string, percent: number) => `Масштаб ${percent} %, вигляд: ${level}`,
    levels: { far: 'огляд', middle: 'гейти', close: 'зблизька' },
  },
  subset: {
    showing: (range: string, total: number) => `Видимі кубіти: ${range} з ${total}`,
    hint: 'На екрані лише частина регістру. Кубіти, заплутані з рештою, не мають власних амплітуд, тож тут показано те, що для них фізично має сенс: спільні ймовірності, вектори Блоха та кореляції.',
    marginals: 'Спільні ймовірності видимих кубітів',
    tooMany:
      'Забагато видимих кубітів, щоб перелічити спільні ймовірності; наблизьте або прокрутіть.',
    entanglement: 'Заплутаність і кореляція',
    entanglementHint:
      'Взаємна інформація між кубітами: 2 біти для пари Белла, 1 біт для класичної кореляції.',
    pair: (a: string, b: string, bits: string, value: number) =>
      `${a} ↔ ${b}: ${bits} ${
        Number.isInteger(value)
          ? plural('uk', value, { one: 'біт', few: 'біти', many: 'бітів', other: 'біта' })
          : 'біта'
      }`,
    none: 'Видимі кубіти не корельовані.',
    outside: (qubit: string) => `${qubit} заплутаний з кубітами поза екраном.`,
  },
  measureStage: {
    probabilities: 'Вимірювання: ось імовірності',
    outcome: 'Випадковий результат вибрано',
    collapse: 'Стан колапсує до результату',
  },
  shots: {
    title: 'Запуски (shots)',
    hint: 'Запустіть схему багато разів, як на справжньому пристрої, і порахуйте результати вимірювань. Без вимірювань наприкінці зчитуються всі кубіти.',
    count: 'Кількість запусків',
    seed: 'Зерно (seed)',
    newSeed: 'Нове зерно',
    run: 'Запустити',
    cancel: 'Скасувати',
    running: 'Виконується…',
    invalid: (max: number) => `Виберіть від 1 до ${max} запусків.`,
    summary: (shots: string, seed: string, sampled: boolean, milliseconds: string) =>
      `Запусків: ${shots}, зерно ${seed}, ${
        sampled ? 'вибірка з кінцевого стану' : 'кожен змодельовано окремо'
      }, за ${milliseconds} мс.`,
    stale: 'Ці результати належать попередній версії схеми.',
    outcomes: 'Результати',
    counts: 'Кількість',
    frequency: 'Частота',
    more: (count: number) =>
      plural('uk', count, {
        one: 'не показано # рідший результат',
        few: 'не показано # рідші результати',
        many: 'не показано # рідших результатів',
        other: 'не показано # рідшого результату',
      }),
  },
  units: {
    qubits,
  },
}
