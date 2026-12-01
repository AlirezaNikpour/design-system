import { effectiveRole, type AtlasRole } from './roles';

export type PublicUser = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: AtlasRole;
};

export function toPublicUser(
  user: {
    id: string;
    name?: string | null;
    email: string;
    image?: string | null;
    role?: unknown;
  },
  adminEmails: readonly string[] = [],
): PublicUser {
  return {
    id: user.id,
    name: user.name ?? null,
    email: user.email,
    image: user.image ?? null,
    role: effectiveRole(user, adminEmails),
  };
}
