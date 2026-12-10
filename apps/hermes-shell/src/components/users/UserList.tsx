'use client';

import { useTranslations } from 'next-intl';
import { KeyRound, Pencil, Trash2 } from 'lucide-react';
import type { HermesUser } from '@hermes/api';
import { isUserLocale, isUserRole } from '@/lib/userOptions';

export interface UserListProps {
  /** Users to render. */
  users: HermesUser[];
  /** The authenticated user's id, so their own row can be marked. */
  currentUserId: number | null;
  /** Admin actions are available. */
  canManage: boolean;
  /** Open the edit dialog for a user. */
  onEdit: (user: HermesUser) => void;
  /** Open the password dialog for a user. */
  onSetPassword: (user: HermesUser) => void;
  /** Ask to delete a user. */
  onDelete: (user: HermesUser) => void;
}

function isRoot(user: HermesUser): boolean {
  return user.username === 'root';
}

function roleLabel(user: HermesUser, t: (key: string) => string): string {
  return isUserRole(user.role) ? t(`roles.${user.role}`) : t('roles.unknown');
}

function localeLabel(user: HermesUser, t: (key: string) => string): string {
  return isUserLocale(user.locale) ? t(`locales.${user.locale}`) : t('locales.unknown');
}

/**
 * Responsive list of users with admin actions.
 *
 * `root` is shown with a recovery-account badge. It can edit its own account
 * and password, but cannot be deleted or demoted from admin.
 *
 * @example
 * <UserList users={users} currentUserId={me.id} canManage onEdit={…} onSetPassword={…} onDelete={…} />
 */
export default function UserList({
  users,
  currentUserId,
  canManage,
  onEdit,
  onSetPassword,
  onDelete,
}: UserListProps) {
  const t = useTranslations('users');

  return (
    <ul role="list" className="divide-y divide-border">
      {users.map((user) => {
        const root = isRoot(user);
        const label = user.display_name || user.username;
        return (
          <li
            key={user.id}
            className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-semibold text-foreground">
                  {label}
                </span>
                {user.id === currentUserId && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-primary">
                    {t('badges.you')}
                  </span>
                )}
                {root && (
                  <span className="rounded-full bg-elevated px-2 py-0.5 text-xs font-medium text-foreground">
                    {t('badges.root')}
                  </span>
                )}
                {user.disabled && (
                  <span className="rounded-full bg-error-soft px-2 py-0.5 text-xs font-medium text-error">
                    {t('badges.disabled')}
                  </span>
                )}
              </div>
              <p className="truncate text-sm text-muted-foreground">
                {user.username} · {roleLabel(user, t)} · {localeLabel(user, t)}
              </p>
              {root && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('rootHint')}
                </p>
              )}
            </div>

            {canManage && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(user)}
                  aria-label={t('actions.editAria', { username: user.username })}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetPassword(user)}
                  aria-label={t('actions.passwordAria', {
                    username: user.username,
                  })}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(user)}
                  disabled={root}
                  aria-label={t('actions.deleteAria', {
                    username: user.username,
                  })}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-error-soft hover:text-error disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
