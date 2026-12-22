import type { Access, FieldAccess, PayloadRequest } from 'payload';

/**
 * Roles of the site's admin panel (ТЗ, section 3.2):
 * - admin    — everything, including users and settings;
 * - editor   — creates, edits and publishes content;
 * - author   — prepares drafts, cannot publish;
 * - operator — works with applications only (added with the application forms).
 */
export const ROLES = ['admin', 'editor', 'author', 'operator'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, { ru: string; en: string }> = {
  admin: { ru: 'Администратор', en: 'Administrator' },
  editor: { ru: 'Редактор', en: 'Editor' },
  author: { ru: 'Автор', en: 'Author' },
  operator: { ru: 'Оператор заявок', en: 'Applications operator' },
};

type UserLike = { roles?: Role[] | null } | null | undefined;

export const hasRole = (user: UserLike, ...roles: Role[]) => !!user?.roles?.some((r) => roles.includes(r));

const userOf = (req: PayloadRequest) => req.user as UserLike;

export const isAdmin: Access = ({ req }) => hasRole(userOf(req), 'admin');
export const isAdminField: FieldAccess = ({ req }) => hasRole(userOf(req), 'admin');

/** Admins and editors (publishing roles). */
export const canPublish: Access = ({ req }) => hasRole(userOf(req), 'admin', 'editor');

/** Anyone who writes content: admins, editors, authors. */
export const canWrite: Access = ({ req }) => hasRole(userOf(req), 'admin', 'editor', 'author');

/**
 * Content readable by the public only when published; staff that write content also see drafts.
 * (The site renders through the Local API with overrideAccess, so this guards the REST API.)
 */
export const publishedOrWriter: Access = ({ req }) => {
  if (hasRole(userOf(req), 'admin', 'editor', 'author')) return true;
  return { _status: { equals: 'published' } };
};
