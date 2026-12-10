const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { clearElectronCache } = require('../electron/clear-cache')

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mesobuilder-cache-test-'))
  try {
    for (const dir of ['Code Cache', 'GPUCache', 'DawnCache', 'Local Storage', 'IndexedDB']) {
      fs.mkdirSync(path.join(profile, dir))
      fs.writeFileSync(path.join(profile, dir, 'data'), 'test')
    }
    const calls = []
    const session = {
      getCacheSize: async () => 123,
      clearCache: async () => calls.push('http'),
      clearStorageData: async options => calls.push(options.storages)
    }
    assert.deepEqual(await clearElectronCache(session, profile), { httpBytes: 123 })
    assert.deepEqual(calls, ['http', ['shadercache', 'cachestorage']])
    for (const dir of ['Code Cache', 'GPUCache', 'DawnCache']) {
      assert.equal(fs.existsSync(path.join(profile, dir)), false)
    }
    for (const dir of ['Local Storage', 'IndexedDB']) {
      assert.equal(fs.readFileSync(path.join(profile, dir, 'data'), 'utf8'), 'test')
    }

    fs.mkdirSync(path.join(profile, 'Code Cache'))
    session.clearCache = async () => { throw new Error('fallo de caché') }
    await assert.rejects(clearElectronCache(session, profile), /fallo de caché/)
    assert.ok(fs.existsSync(path.join(profile, 'Code Cache')))
    console.log('Limpieza de cachés y conservación de datos verificadas.')
  } finally {
    fs.rmSync(profile, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
