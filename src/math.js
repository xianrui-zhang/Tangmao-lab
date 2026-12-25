import {QuestionEngine} from 'edu-bank'

// Pick the two parts first. Their sum is the largest number in either
// addition or subtraction, so every exercise stays within the selected range.
function parts(limit, pick) {
  const roll = pick(1, 100)
  if (roll <= 4) return [pick(1, limit), 0]
  if (limit >= 50) {
    // Mix whole tens, a two-digit number and a small number, two larger
    // numbers, and a few familiar exercises from the level below.
    if (roll <= 20) {
      const tens = pick(1, limit / 10 - 1)
      return [10 * tens, 10 * pick(1, limit / 10 - tens)]
    }
    if (roll <= 60) {
      const units = pick(1, 9)
      return [pick(11, limit - units), units]
    }
    if (roll <= 90) {
      const total = pick(22, limit)
      const first = pick(10, total - 10)
      return [first, total - first]
    }
    return parts(20, pick)
  }
  // Within 20, mix small facts, bridging ten, and a teen plus a small number.
  if (limit === 20 && roll > 60) {
    const total = pick(11, 18)
    const first = pick(total - 9, 9)
    return [first, total - first]
  }
  if (limit === 20 && roll > 27) {
    const first = pick(10, 19)
    return [first, pick(1, 20 - first)]
  }
  const total = pick(2, 10)
  const first = pick(1, total - 1)
  return [first, total - first]
}

function choices(answer, limit, pick) {
  // Make both distractors plausible, including carrying/borrowing mistakes.
  const offsets = limit >= 20 && pick(1, 3) === 1 ? [10, -10] : [2, -2, 3, -3]
  const nearby = steps => {
    const possible = steps.map(d => answer + d).filter(n => n >= 0 && n <= limit)
    return possible[pick(0, possible.length - 1)]
  }
  const options = [answer, nearby([1, -1]), nearby(offsets)]
  for (let i = options.length - 1; i > 0; i--) {
    const j = pick(0, i)
    const tmp = options[i]
    options[i] = options[j]
    options[j] = tmp
  }
  return options
}

// Exact rational arithmetic keeps stored answers free of floating-point drift.
export function toRatio(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0 || v > 100000) return null
    const s = String(v)
    if (s.includes('e')) return null
    const [i, d = ''] = s.split('.')
    return {n: Number(i + d), d: 10 ** d.length}
  }
  if (typeof v === 'string' && /^\d+\/\d+$/.test(v)) {
    const [n, d] = v.split('/').map(Number)
    return d > 0 && n <= 100000 && d <= 10000 ? {n, d} : null
  }
  return null
}

export function evaluate(a, op, b) {
  const x = toRatio(a), y = toRatio(b)
  if (!x || !y) return null
  const n = op === '+' ? x.n * y.d + y.n * x.d
    : op === '-' ? x.n * y.d - y.n * x.d
    : op === '×' ? x.n * y.n
    : op === '÷' && y.n !== 0 ? x.n * y.d : null
  const d = op === '×' ? x.d * y.d : op === '÷' ? x.d * y.n : x.d * y.d
  return n === null ? null : {n, d}
}

export function sameValue(a, b) {
  const x = a && typeof a === 'object' ? a : toRatio(a)
  const y = b && typeof b === 'object' ? b : toRatio(b)
  return !!x && !!y && x.n * y.d === y.n * x.d
}

const engine = new QuestionEngine()
const shuffle = arr => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

// edu-bank emits three or four choices; the island's quiz and fishing board
// show three, so keep the correct answer plus two distinct distractors.
function adaptBankQuestion(raw) {
  const answer = String(raw.answer)
  const others = shuffle([...new Set(raw.options.map(String).filter(o => o !== answer))])
  const options = shuffle([answer, ...others.slice(0, 2)])
  return {
    text: raw.text, sub: raw.sub, tip: raw.tip || '', kp: raw.kp,
    passage: raw.passage || '', options, answer, input: false
  }
}

export function nextBankQuestion(gradeKey, previous = null) {
  const grade = Number(gradeKey[1])
  const volume = gradeKey[2] === 'a' ? 'up' : 'down'
  let q
  for (let i = 0; i < 24; i++) {
    q = adaptBankQuestion(engine.toChoice(engine.gen('math', grade, undefined, volume)))
    if (q.options.length === 3 && (!previous || q.text !== previous.text)) break
  }
  return q
}

export function nextQuestion(level = '50', previous = null, rng = Math.random) {
  if (/^g[1-6][ab]$/.test(level)) return nextBankQuestion(level, previous)
  const limit = level === 'plus' || level === '10' ? 10 : level === '20' ? 20 : level === '100' ? 100 : 50
  const pick = (low, high) => Math.min(high, low + Math.floor(rng() * (high - low + 1)))
  const op = level === 'plus' || pick(0, 1) === 0 ? '+' : '-'
  let [first, b] = parts(limit, pick)
  if (pick(0, 1) && (op === '+' || first <= 20 || b === 0)) [first, b] = [b, first]

  const sameOrder = previous && previous.b === b && (op === '+' ? previous.a === first : previous.a === first + b)
  const reversed = previous && op === '+' && previous.a === b && previous.b === first
  if (previous?.op === op && (sameOrder || reversed)) {
    // Vary the total instead of retrying indefinitely with a fixed random source.
    if (first + b < limit) first++
    else if (first > 0) first--
    else b--
  }
  const a = op === '+' ? first : first + b
  const answer = op === '+' ? first + b : first
  return {a, b, op, answer, options: choices(answer, limit, pick)}
}

function spoken(n) {
  const digit = '零一二三四五六七八九'
  if (n < 10) return digit[n]
  if (n === 100) return '一百'
  if (n < 10000) {
    const units = ['', '十', '百', '千']
    const s = String(n)
    let out = ''
    let zero = false
    for (let i = 0; i < s.length; i++) {
      const d = Number(s[i]), place = units[s.length - 1 - i]
      if (d === 0) zero = true
      else {
        if (zero && out) out += '零'
        out += (d === 1 && place === '十' ? '' : digit[d]) + place
        zero = false
      }
    }
    return out
  }
  return String(n)
}

const spokenOp = {'+': '加上', '-': '减去', '×': '乘以', '÷': '除以'}

export function readQuestion(q) {
  if (q.text) return (q.passage ? q.passage + ' ' : '') + q.text
  return spoken(q.a) + (spokenOp[q.op] || '加上') + spoken(q.b) + '，等于几？'
}
