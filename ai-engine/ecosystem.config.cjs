module.exports = {
  apps: [
    {
      name: 'axiom-ai-engine',
      script: 'server-minimal.js',
      cwd: '/home/user/axiom-monorepo/ai-engine',
      env: {
        NODE_ENV: 'development',
        PORT: 3002
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork'
    }
  ]
}
