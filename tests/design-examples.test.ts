// Mega-DOS contributors and OpenAI Codex. MIT, see LICENSE.
import assert from 'node:assert/strict'
import test from 'node:test'
import { checkDesignExample } from '../scripts/design-examples.mjs'

test('Design examples reject a missing type, an unknown fence and a mismatched call', () => {
  const check = (kind: string, text: string) => checkDesignExample(kind, text, '/design/specs/09/')
  assert.throws(() => check('c', 'absent_type field;'), /c example failed/)
  assert.throws(() => check('unknown', 'unclassified'), /unclassified/)
  assert.throws(() => check('asm', '.md.calls a, b\na:\n  bl c\n'), /call target/)
  assert.throws(
    () => check('asm', '.md.calls a, b\na:\n  bl b\n  invalid_opcode\n'),
    /asm example failed/,
  )
})
