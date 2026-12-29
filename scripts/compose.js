const { spawnSync } = require('child_process');

// Both Docker Compose and Podman Compose are supported.  A detected but
// unusable Docker installation must not prevent the Podman fallback.
const args = process.argv.slice(2);
const candidates = process.platform === 'win32'
  ? [['docker', ['compose', ...args]], ['python', ['-m', 'podman_compose', ...args]], ['py', ['-m', 'podman_compose', ...args]]]
  : [['docker', ['compose', ...args]], ['podman', ['compose', ...args]], ['podman-compose', args]];

for (const [command, commandArgs] of candidates) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit' });
  if (!result.error && result.status === 0) process.exit(0);
}
process.exit(1);
