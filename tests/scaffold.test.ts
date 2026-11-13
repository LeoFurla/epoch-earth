import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
) as { name: string; version: string }

describe('M0 scaffold', () => {
  it('package identity and version are well-formed', () => {
    expect(pkg.name).toBe('epoch-earth')
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/)
  })
})
