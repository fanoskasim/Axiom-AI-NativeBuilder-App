module.exports = {
  apps: [
    {
      name: 'axiom-backend',
      script: 'npx',
      args: 'ts-node --transpile-only src/server.ts',
      cwd: '/home/user/axiom-monorepo/backend',
      env: {
        NODE_ENV: 'development',
        PORT: 3001,
        AI_ENGINE_URL: 'http://localhost:3002'
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork'
    }
  ]
}
