import test from 'node:test'
import assert from 'node:assert/strict'
import { nextQuestion, readQuestion, evaluate, sameValue } from '../src/math.js'
import { grades, newGame } from '../src/game.js'
import { makePanel, fishing } from '../src/views.js'
import { BANKS } from 'edu-bank'

test('speech uses natural Chinese numbers from zero through one hundred', () => {
  assert.equal(readQuestion({a:0, op:'+', b:7}), '零加上七，等于几？')
  assert.equal(readQuestion({a:10, op:'-', b:9}), '十减去九，等于几？')
  assert.equal(readQuestion({a:17, op:'+', b:3}), '十七加上三，等于几？')
  assert.equal(readQuestion({a:50, op:'-', b:26}), '五十减去二十六，等于几？')
  assert.equal(readQuestion({a:100, op:'-', b:28}), '一百减去二十八，等于几？')
  assert.equal(readQuestion({a:90, op:'-', b:20}), '九十减去二十，等于几？')
})

for (const subject of ['chinese', 'math', 'english']) {
  for (const grade of Object.keys(grades)) {
    test(subject + ' ' + grades[grade] + ' draws three-option questions from the edu-bank catalog', () => {
      let prev = null
      const kps = new Set()
      const answerIndices = [0, 0, 0]
      for (let i = 0; i < 60; i++) {
        const q = nextQuestion(grade, prev, subject)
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
      assert.ok(kps.size > 1, subject + ' ' + grades[grade] + ' should cover multiple knowledge points')
      assert.ok(answerIndices.every(n => n > 5))
    })
  }
}

test('grade questions map to their edu-bank volume and stay distinct across grades', () => {
  const catalog = BANKS.math.catalog
  for (const grade of Object.keys(grades)) {
    const g = Number(grade[1]), volume = grade[2] === 'a' ? 'up' : 'down'
    const allowed = catalog.filter(c => c.grade === g && c.volume === volume).map(c => c.kp)
    if (!allowed.length) continue
    for (let i = 0; i < 20; i++) {
      const q = nextQuestion(grade, null, 'math')
      assert.ok(allowed.some(kp => q.kp === kp || q.kp.startsWith(kp + '·')),
        grade + ' got ' + q.kp + ' outside ' + volume)
    }
  }
  const first = Array.from({length: 20}, () => nextQuestion('g1a', null, 'chinese').text)
  const sixth = Array.from({length: 20}, () => nextQuestion('g6b', null, 'chinese').text)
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
