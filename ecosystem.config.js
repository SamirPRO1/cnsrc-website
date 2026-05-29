module.exports = {
  apps: [
    {
      name: "cnsrc-website",
      script: "node_modules/.bin/next",
      args: "start --port 3000",
      cwd: "/home/ubuntu/cnsrc-website",
      env_file: ".env.production",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
    },
  ],
};
