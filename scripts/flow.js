const { spawnSync } = require('child_process');
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status) process.exit(result.status);
}
// Keeps the command portable across Docker Compose and Podman Compose.
run(process.execPath, ['scripts/compose.js', 'up', '--build', '-d', '--wait']);
run(process.execPath, ['--test', '--test-concurrency=1', 'test/flow.test.js']);
