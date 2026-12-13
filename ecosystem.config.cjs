const root = "/root/electihr";

module.exports = {
  apps: [
    {
      name: "electi-hr-api",
      cwd: `${root}/apps/api`,
      script: "dist/main.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "4001",
      },
    },
    {
      name: "electi-hr-web",
      cwd: `${root}/apps/web`,
      script: `${root}/node_modules/next/dist/bin/next`,
      args: "start -H 127.0.0.1 -p 3034",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "3034",
        NEXT_PUBLIC_API_URL: "https://hr.electi.sa/api",
      },
    },
  ],
};
