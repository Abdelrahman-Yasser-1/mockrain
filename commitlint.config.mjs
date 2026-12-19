// Conventional Commits with a required scope and a header of at most 100 characters.
// The history moved from rn-tempo uses the `local-backend` scope, so it stays allowed.
const types = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
const scopes = ['app', 'engine', 'guide', 'docker', 'brand', 'repo', 'docs', 'specs', 'ci', 'deps', 'release', 'local-backend'];

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', types],
    'scope-enum': [2, 'always', scopes],
    'scope-empty': [2, 'never'],
    'header-max-length': [2, 'always', 100],
  },
};
