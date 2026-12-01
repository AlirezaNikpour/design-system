export type PublicUser = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
};

export function toPublicUser(user: {
  id: string;
  name?: string | null;
  email: string;
  image?: string | null;
}): PublicUser {
  return {
    id: user.id,
    name: user.name ?? null,
    email: user.email,
    image: user.image ?? null,
  };
}