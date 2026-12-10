'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useAppUrl, useAuth, useAuthGuard } from '@hermes/shared-auth';
import { AppHeader, ErrorBanner, LoadingSpinner, PageContainer, SearchInput } from '@hermes/ui';
import { buildConversations } from '@hermes/api';
import { useChatData } from '@/hooks/useChatData';
import { useStationAlias } from '@/hooks/useStationAlias';
import { ConversationList } from '@/components/home/ConversationList';

/**
 * Conversation list page — authenticated home for hermes-chat-final.
 *
 * Shows all conversations grouped by station, with debounced search,
 * loading/empty/error states, and a FAB to start a new chat.
 *
 * @example
 * // Rendered at /chat in co-deployed mode
 * <ConversationListPage />
 */
export default function ConversationListPage() {
  const t = useTranslations('home');
  const user = useAuthGuard();
  const { logout } = useAuth();
  const { messages, loading, error, refresh } = useChatData();
  const { aliasMap, getAlias } = useStationAlias();
  const tc = useTranslations('common');
  const shellUrl = useAppUrl('shell', '/', '/');

  const [query, setQuery] = useState('');

  const conversations = useMemo(
    () => buildConversations(messages, aliasMap),
    [messages, aliasMap],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const alias = getAlias(c.station);
      return (
        c.station.toLowerCase().includes(q) ||
        (alias ?? '').toLowerCase().includes(q)
      );
    });
  }, [conversations, query, getAlias]);

  function resolveName(station: string): string {
    return getAlias(station) ?? station.toUpperCase();
  }

  function handleLogout() {
    logout();
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </main>
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <LoadingSpinner label={t('loading')} />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col">
      <AppHeader
        variant="app"
        width="content"
        backHref={shellUrl}
        backLabel={tc('backToHermes')}
        title={t('title')}
        actions={
          <>
            <button
              onClick={refresh}
              aria-label={t('refresh')}
              className="min-h-touch min-w-touch rounded-lg p-2 hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              🔄
            </button>
            <button
              onClick={handleLogout}
              className="min-h-touch rounded-lg px-3 py-2 text-sm font-medium text-foreground/60 hover:text-red-500"
            >
              {t('logout')}
            </button>
          </>
        }
      />

      <PageContainer width="content" paddingY="none" paddingX={false} className="flex min-h-0 flex-1 flex-col">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={t('searchPlaceholder')}
        />

        {error && (
          <div className="px-4 pt-3">
            <ErrorBanner message={error} />
            <button
              onClick={refresh}
              className="mt-2 min-h-touch w-full rounded-lg px-4 py-2 text-sm text-orange-600 hover:bg-gray-100 dark:text-orange-400 dark:hover:bg-gray-800"
            >
              {t('retry')}
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          <ConversationList conversations={filtered} resolveName={resolveName} />
        </div>
      </PageContainer>

      <div className="absolute bottom-6 right-6">
        <Link
          href="/new-chat"
          aria-label={t('newChat')}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-2xl font-bold text-white shadow-lg hover:bg-orange-600"
        >
          +
        </Link>
      </div>
    </main>
  );
}