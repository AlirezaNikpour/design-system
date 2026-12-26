/** GitHub zipballs unpack as `owner-repo-<sha>`, usually the full 40-character commit. */
const GITHUB_ARCHIVE_SHA = /-[0-9a-f]{7,40}$/i;

/**
 * Short label for the Atlas header. GitHub maps use the repository name;
 * dropped GitHub zips drop the archive commit suffix.
 */
export function readableProjectName(projectName: string, githubFullName?: string | null): string {
  const repo = githubFullName?.split('/').pop()?.trim();
  if (repo) return repo;
  const trimmed = projectName.trim();
  return trimmed.replace(GITHUB_ARCHIVE_SHA, '') || trimmed || projectName;
}
