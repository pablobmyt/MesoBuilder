const fs = require('fs')
const path = require('path')

async function clearElectronCache(electronSession, userData) {
  const httpBytes = await electronSession.getCacheSize()
  await electronSession.clearCache()
  await electronSession.clearStorageData({ storages: ['shadercache', 'cachestorage'] })

  for (const directory of ['Code Cache', 'GPUCache', 'DawnCache']) {
    fs.rmSync(path.join(userData, directory), { recursive: true, force: true })
  }
  return { httpBytes }
}

module.exports = { clearElectronCache }
