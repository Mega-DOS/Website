// Check the source visible to readers, without linking or running guest code.
// Mega-DOS contributors and OpenAI Codex. MIT, see LICENSE.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

export function checkDesignExample(language, text, path) {
  const run = (tool, args, input) => {
    try {
      execFileSync(tool, args, { input, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (error) {
      throw new Error(`${path} ${language} example failed. ${error.message}`, { cause: error })
    }
  }
  if (language === 'text') return
  if (language === 'sh') return run('sh', ['-n'], text)
  if (language === 'c' || language === 'objective-c') {
    return run(
      'clang',
      ['-x', language, '-ffreestanding', '-std=c2x', '-Werror', '-fsyntax-only', '-'],
      text,
    )
  }
  if (language === 'asm') {
    // Spec 09 proposes a directive Clang does not implement. Check this
    // example's single direct edge separately, then assemble its instructions.
    const [declaration, ...lines] = text.trim().split('\n')
    const edge = /^\.md\.calls\s+(\w+),\s*(\w+)$/.exec(declaration)
    assert(edge, path + ' needs one .md.calls declaration')
    assert.equal(lines[0], edge[1] + ':', path + ' caller')
    const targets = lines.map((line) => /^\s*bl\s+(\w+)\s*$/.exec(line)?.[1]).filter(Boolean)
    assert.deepEqual(targets, [edge[2]], path + ' call target')
    return run(
      'clang',
      ['--target=aarch64-none-elf', '-x', 'assembler', '-c', '-o', '/dev/null', '-'],
      lines.join('\n') + '\n',
    )
  }
  assert.fail(path + ' has an unclassified Design example')
}
