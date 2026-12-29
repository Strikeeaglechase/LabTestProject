const sourceCommit = process.env.CI_COMMIT_SHA;
const token = process.env.HOMELAB_GIT_TOKEN;
const dryRun = process.argv[2] === '--dry-run';

if (process.argv.length > (dryRun ? 3 : 2)) {
  throw new Error('Usage: node scripts/promote-home-lab.mjs [--dry-run]');
}
if (!/^[a-f0-9]{40}$/i.test(sourceCommit ?? '')) {
  throw new Error('CI_COMMIT_SHA must be a full Git commit SHA');
}
if (!token) {
  throw new Error('HOMELAB_GIT_TOKEN is required');
}

const image = 'ghcr.io/strikeeaglechase/labtestproject';
const path = 'apps/labtest/deployment.yaml';
const url = `https://api.github.com/repos/Strikeeaglechase/HomeLab/contents/${path}`;
const headers = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
  'User-Agent': 'StrikeLab-Woodpecker',
};

async function githubRequest(method, requestUrl, body) {
  const response = await fetch(requestUrl, {
    method,
    headers: {
      ...headers,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`GitHub ${method} ${path} failed (${response.status}): ${data.message ?? 'unknown error'}`);
  }
  return data;
}

const file = await githubRequest('GET', `${url}?ref=master`);
if (file.type !== 'file' || file.encoding !== 'base64' || !file.sha) {
  throw new Error(`GitHub returned an unexpected response for ${path}`);
}

const original = Buffer.from(file.content.replace(/\s/g, ''), 'base64').toString('utf8');
const imageLine = /^([ \t]*image:[ \t]*ghcr\.io\/strikeeaglechase\/labtestproject:)([a-f0-9]{40})([ \t]*(?:#.*)?)$/gim;
const matches = [...original.matchAll(imageLine)];
if (matches.length !== 1) {
  throw new Error(`Expected one ${image} image line in ${path}; found ${matches.length}`);
}

if (matches[0][2].toLowerCase() === sourceCommit.toLowerCase()) {
  console.log(`${path} already references ${image}:${sourceCommit}`);
  process.exit(0);
}

const updated = original.replace(imageLine, (_line, prefix, _oldTag, suffix) => `${prefix}${sourceCommit}${suffix}`);
if (dryRun) {
  console.log(`Would update ${path} to ${image}:${sourceCommit}`);
  process.exit(0);
}

const result = await githubRequest('PUT', url, {
  message: `Promote LabTestProject image ${sourceCommit.slice(0, 12)}`,
  content: Buffer.from(updated, 'utf8').toString('base64'),
  sha: file.sha,
  branch: 'master',
});
console.log(`Promoted ${image}:${sourceCommit} in HomeLab commit ${result.commit.sha}`);
