export type ProjectAccess = 'owner' | 'view';

export type GitHubRepoSummary = {
  owner: string;
  name: string;
  fullName: string;
  private: boolean;
  description: string | null;
  defaultBranch: string | null;
  updatedAt: string | null;
  language: string | null;
  archived: boolean;
  fork: boolean;
  htmlUrl: string | null;
};

export type SharedBy = {
  name: string | null;
  email: string;
};

export type AtlasProjectSummary = {
  id: string;
  fullName: string;
  owner: string;
  name: string;
  defaultBranch: string | null;
  private: boolean;
  description: string | null;
  updatedAt: string;
  access: ProjectAccess;
  sharedBy: SharedBy | null;
};

export type AccessGrantSummary = {
  id: string;
  email: string;
  role: 'view';
  createdAt: string;
  /** True until someone signs in with this email. */
  pending: boolean;
};

export type GithubProjectMeta = {
  id: string;
  fullName: string;
  access: ProjectAccess;
  private: boolean;
};
