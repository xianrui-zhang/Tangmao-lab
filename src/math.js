import {QuestionEngine} from 'edu-bank'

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

export function nextBankQuestion(gradeKey, subject = 'math', previous = null) {
  const grade = Number(gradeKey[1])
  const volume = gradeKey[2] === 'a' ? 'up' : 'down'
  let q
  for (let i = 0; i < 24; i++) {
    q = adaptBankQuestion(engine.toChoice(engine.gen(subject, grade, undefined, volume)))
    if (q.options.length === 3 && (!previous || q.text !== previous.text)) break
  }
  return q
}

export function nextQuestion(gradeKey = 'g3a', previous = null, subject = 'math') {
  return nextBankQuestion(/^g[1-6][ab]$/.test(gradeKey) ? gradeKey : 'g3a', subject, previous)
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
