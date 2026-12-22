import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload';
import { ROLES, ROLE_LABELS, hasRole, isAdmin, isAdminField } from '../access.ts';

/**
 * The very first account (the "create first user" screen) is always an administrator. Otherwise it
 * would get the default role "author", and since only administrators assign roles, nobody could.
 */
export const firstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create') return data;
  const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true, req });
  if (totalDocs === 0) data.roles = ['admin'];
  return data;
};

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: { ru: 'Пользователь', en: 'User' }, plural: { ru: 'Пользователи', en: 'Users' } },
  auth: {
    // Lock the account after repeated wrong passwords.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60, // one working day, seconds
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'roles'],
    group: { ru: 'Администрирование', en: 'Administration' },
  },
  access: {
    // Everyone signed in sees their own account; only admins manage others.
    read: ({ req }) => (hasRole(req.user as never, 'admin') ? true : req.user ? { id: { equals: req.user.id } } : false),
    create: isAdmin,
    update: ({ req }) => (hasRole(req.user as never, 'admin') ? true : req.user ? { id: { equals: req.user.id } } : false),
    delete: isAdmin,
    admin: ({ req }) => !!req.user,
  },
  hooks: { beforeChange: [firstUserIsAdmin] },
  fields: [
    { name: 'name', type: 'text', label: { ru: 'Имя', en: 'Name' } },
    {
      name: 'roles',
      type: 'select',
      label: { ru: 'Роли', en: 'Roles' },
      hasMany: true,
      required: true,
      defaultValue: ['author'],
      options: ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
      // A user cannot give themselves more rights.
      access: { create: isAdminField, update: isAdminField },
      saveToJWT: true,
    },
  ],
};
