// PM2 process file for the API. Usage (from the repo root):
//   cd backend && npm ci && npx prisma generate && npm run build && npx prisma migrate deploy
//   pm2 start ../deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: 'golden-heart-api',
      cwd: __dirname + '/../backend',
      script: 'dist/server.js',
      instances: 1, // rate limiting uses in-memory storage; scale out only with a shared store
      env: { NODE_ENV: 'production' },
      max_memory_restart: '300M',
      time: true,
    },
  ],
};
