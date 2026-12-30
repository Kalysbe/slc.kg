import { APIError, type CollectionBeforeChangeHook, type CollectionBeforeOperationHook, type CollectionConfig } from 'payload';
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

export const MIN_PASSWORD = 12;
/** Payload itself accepts three characters. Passwords already set keep working until they are changed. */
export const longPassword: CollectionBeforeOperationHook = ({ args, operation }) => {
  const password = ['create', 'update', 'updateByID', 'resetPassword'].includes(operation) ? (args as { data?: { password?: unknown } }).data?.password : undefined;
  if (typeof password === 'string' && password && password.length < MIN_PASSWORD) throw new APIError(`Пароль должен быть не короче ${MIN_PASSWORD} символов`, 400, undefined, true);
  return args;
};

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: { ru: 'Пользователь', en: 'User' }, plural: { ru: 'Пользователи', en: 'Users' } },
  auth: {
    // Lock the account after repeated wrong passwords.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 8 * 60 * 60, // one working day, seconds
    // Never over plain http (browsers make an exception for localhost).
    cookies: { sameSite: 'Lax', secure: process.env.NODE_ENV === 'production' },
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
  hooks: { beforeOperation: [longPassword], beforeChange: [firstUserIsAdmin] },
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
