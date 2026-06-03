const { spawn } = require("child_process");

const child = spawn("npm", ["run", "dev"], {
  cwd: "C:\\Users\\memed\\Downloads\\Build\\onepercent",
  shell: true,
  stdio: "pipe",
  windowsHide: true,
});

child.stdout.on("data", (d) => process.stdout.write(d));
child.stderr.on("data", (d) => process.stderr.write(d));
child.on("exit", (code) => process.exit(code ?? 0));
