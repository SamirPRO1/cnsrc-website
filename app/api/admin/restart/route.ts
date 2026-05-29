import { spawn } from "child_process";

const PM2 = "/home/ubuntu/.nvm/versions/node/v20.20.2/bin/pm2";

export async function POST() {
  // Schedule pm2 restart in a detached child so the daemon can kill *this*
  // process freely. Delay slightly so the response below is flushed first —
  // otherwise the client sees a dropped connection and a confusing error.
  setTimeout(() => {
    const child = spawn(PM2, ["restart", "cnsrc-website"], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
  }, 300);

  return Response.json({ ok: true, scheduled: true });
}
