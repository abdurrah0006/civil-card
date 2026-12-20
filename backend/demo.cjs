// Optional isolated database for public portfolio demos. Production uses npm start.
const path = require('node:path')
const { randomBytes } = require('node:crypto')
const { MongoMemoryServer, MongoMemoryReplSet, MongoBinary } = require('mongodb-memory-server-core')
const binary = { downloadDir: path.join(__dirname, '.mongo-demo'), version: '7.0.24' }

async function launch() {
  if (process.argv.includes('--prepare')) {
    if (!process.env.MONGO_URI) await MongoBinary.getPath(binary)
    return
  }
  if (process.env.MONGO_URI) {
    if (!process.env.JWT_SECRET) throw Error('Set a persistent JWT_SECRET for the hosted database')
  } else {
    if (process.env.DEMO_DATABASE !== 'temporary') throw Error('Set MONGO_URI or explicitly enable temporary demo mode')
    const args = ['--wiredTigerCacheSizeGB', '0.25', '--quiet']
    const db = await MongoMemoryReplSet.create({ binary, replSet: { count: 1, storageEngine: 'wiredTiger' }, instanceOpts: [{ args, ip: '127.0.0.1' }] })
    process.env.MONGO_URI = db.getUri('portfolio_demo')
    process.env.JWT_SECRET = randomBytes(48).toString('hex')
    process.once('SIGTERM', async () => { await db.stop(); process.exit(0) })
    console.log('Temporary demo database ready. Demo records expire on restart.')

  }
  require('./server.js').start()
}
launch().catch(error => {
  console.error('Demo startup failed:', error.name, error.code || 'Check database configuration')
  process.exit(1)
})
