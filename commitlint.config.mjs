// Conventional Commits with a required scope and a header of at most 100 characters.
const types = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
const scopes = ['app', 'engine', 'guide', 'docker', 'brand', 'repo', 'docs', 'specs', 'ci', 'deps', 'release'];

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', types],
    'scope-enum': [2, 'always', scopes],
    'scope-empty': [2, 'never'],
    'header-max-length': [2, 'always', 100],
  },
};
