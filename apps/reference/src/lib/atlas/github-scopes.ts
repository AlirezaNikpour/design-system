/**
 * Extra GitHub OAuth scopes. Better Auth already requests `read:user` and
 * `user:email`. `repo` is what lets Atlas list and download private repositories
 * the signed-in user can already access on GitHub.
 */
export const GITHUB_REPO_SCOPES = ['repo'] as const;
