import test from 'node:test'
import assert from 'node:assert/strict'
import { nextQuestion, readQuestion, evaluate, sameValue } from '../src/math.js'
import { grades, newGame } from '../src/game.js'
import { makePanel, fishing } from '../src/views.js'
import { BANKS } from 'edu-bank'

function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function check(q, prev, limit) {
  assert.ok(q.op === '+' || q.op === '-')
  assert.equal(q.answer, q.op === '+' ? q.a + q.b : q.a - q.b)
  assert.equal(q.options.length, 3)
  assert.equal(new Set(q.options).size, 3)
  assert.ok(q.options.includes(q.answer))
  for (const n of [q.a, q.b, ...q.options]) {
    assert.ok(Number.isInteger(n) && n >= 0 && n <= limit)
  }
  if (prev?.op === q.op) {
    assert.ok(q.a !== prev.a || q.b !== prev.b)
    if (q.op === '+') assert.ok(q.a !== prev.b || q.b !== prev.a)
  }
}

for (const [level, limit] of [['plus', 10], ['10', 10], ['20', 20], ['50', 50], ['100', 100]]) {
  test(level + ' stays in range and varies answer positions', () => {
    const rng = seeded(1234)
    let prev = null, plus = 0
    const answerIndices = [0, 0, 0]
    for (let i = 0; i < 4000; i++) {
      const q = nextQuestion(level, prev, rng)
      check(q, prev, limit)
      answerIndices[q.options.indexOf(q.answer)]++
      if (q.op === '+') plus++
      prev = q
    }
    assert.ok(answerIndices.every(n => n > 1100 && n < 1600))
    if (level === 'plus') assert.equal(plus, 4000)
    else assert.ok(plus > 1800 && plus < 2200)
  })
  test(level + ' handles constant random sources at both edges', () => {
    for (const value of [0, .25, .5, .99, 1 - Number.EPSILON]) {
      let prev = null
      for (let i = 0; i < 10; i++) {
        const q = nextQuestion(level, prev, () => value)
        check(q, prev, limit)
        prev = q
      }
    }
  })
}

test('20 combines small facts, crossing ten and teen arithmetic', () => {
  const rng = seeded(2026)
  let small = 0, crossing = 0, teens = 0
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('20', null, rng)
    check(q, null, 20)
    const [a,b] = q.op === '+' ? [q.a, q.b] : [q.answer, q.b]
    if (a + b <= 10) small++
    else if (a < 10 && b < 10) crossing++
    else teens++
  }
  assert.ok(small > 300 && crossing > 600 && teens > 450)
})

test('50 is the default, with smaller facts, double digits, carrying and borrowing', () => {
  const rng = seeded(4567), same = seeded(4567)
  let small = 0, twoDigit = 0, carry = 0, borrow = 0, make50 = 0, from50 = 0
  let prev = null
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion(undefined, prev, rng)
    assert.deepEqual(q, nextQuestion('50', prev, same))
    check(q, prev, 50)
    const {a,b,op,answer} = q
    if (Math.max(a,b,answer) <= 20) small++
    if (a >= 10 && b >= 10 && a % 10 && b % 10) twoDigit++
    if (op === '+' && answer > 20 && a % 10 + b % 10 >= 10) carry++
    if (op === '-' && a > 20 && a % 10 < b % 10) borrow++
    if (op === '+' && answer === 50) make50++
    if (op === '-' && a === 50) from50++
    prev = q
  }
  assert.ok(small > 100 && twoDigit > 200)
  assert.ok(carry > 100 && borrow > 100)
  assert.ok(make50 > 20 && from50 > 20)
})

test('speech uses natural Chinese numbers from zero through one hundred', () => {
  assert.equal(readQuestion({a:0, op:'+', b:7}), '零加上七，等于几？')
  assert.equal(readQuestion({a:10, op:'-', b:9}), '十减去九，等于几？')
  assert.equal(readQuestion({a:17, op:'+', b:3}), '十七加上三，等于几？')
  assert.equal(readQuestion({a:50, op:'-', b:26}), '五十减去二十六，等于几？')
  assert.equal(readQuestion({a:100, op:'-', b:28}), '一百减去二十八，等于几？')
  assert.equal(readQuestion({a:90, op:'-', b:20}), '九十减去二十，等于几？')
})

for (const grade of Object.keys(grades)) {
  test(grades[grade] + ' draws three-option questions from the edu-bank math catalog', () => {
    let prev = null
    const kps = new Set()
    const answerIndices = [0, 0, 0]
    for (let i = 0; i < 60; i++) {
      const q = nextQuestion(grade, prev)
      assert.ok(typeof q.text === 'string' && q.text.length > 0, JSON.stringify(q))
      assert.ok(typeof q.sub === 'string' && q.sub.length > 0, JSON.stringify(q))
      assert.ok(typeof q.kp === 'string' && q.kp.length > 0, JSON.stringify(q))
      assert.equal(q.input, false)
      assert.equal(q.options.length, 3)
      assert.equal(new Set(q.options).size, 3)
      assert.ok(q.options.includes(q.answer))
      assert.equal(typeof q.answer, 'string')
      if (prev) assert.notEqual(q.text, prev.text)
      assert.ok(readQuestion(q).includes(q.text))
      kps.add(q.kp)
      answerIndices[q.options.indexOf(q.answer)]++
      prev = q
    }
    assert.ok(kps.size > 1, grades[grade] + ' should cover multiple knowledge points')
    assert.ok(answerIndices.every(n => n > 5))
  })
}

test('grade questions map to their edu-bank volume and stay distinct across grades', () => {
  const catalog = BANKS.math.catalog
  for (const grade of Object.keys(grades)) {
    const g = Number(grade[1]), volume = grade[2] === 'a' ? 'up' : 'down'
    const allowed = catalog.filter(c => c.grade === g && c.volume === volume).map(c => c.kp)
    if (!allowed.length) continue
    for (let i = 0; i < 20; i++) {
      const q = nextQuestion(grade)
      assert.ok(allowed.some(kp => q.kp === kp || q.kp.startsWith(kp + '·')),
        grade + ' got ' + q.kp + ' outside ' + volume)
    }
  }
  const first = Array.from({length: 20}, () => nextQuestion('g1a').text)
  const sixth = Array.from({length: 20}, () => nextQuestion('g6b').text)
  assert.ok(first.every(t => !sixth.includes(t)))
})

test('exact rational evaluation validates numeric save entries', () => {
  assert.ok(sameValue(evaluate(2.5, '+', 1.25), 3.75))
  assert.ok(sameValue(evaluate('3/4', '-', '1/6'), '7/12'))
  assert.ok(sameValue(evaluate(12, '×', '1/2'), 6))
  assert.ok(sameValue(evaluate(12, '÷', '1/2'), 24))
  assert.ok(!sameValue(evaluate(12, '÷', 0), 0))
  assert.ok(!sameValue(evaluate(2.5, '+', 1.25), '7/2'))
})

test('bank question text and options are escaped in quiz and fishing views', () => {
  const s = newGame()
  s.grade = 'g5a'
  const q = {text: 'x + 17 > 26', sub: '比大小', options: ['<', '>', '='], answer: '>', tried: [], done: false, hint: null}
  const view = makePanel(s, 'math', null, q)
  assert.ok(view.html.includes('&lt;') && view.html.includes('&gt;'))
  assert.ok(!view.html.includes('<span><</span>'))
  assert.ok(view.html.includes('data-act="answer:0"'))
  const fish = fishing(q, s)
  assert.ok(fish.html.includes('&lt;') && fish.html.includes('&gt;'))
})
