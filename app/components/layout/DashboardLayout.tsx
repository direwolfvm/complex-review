'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { CaseEvent } from '@/lib/types/database';
import LogoTile from '@/components/layout/LogoTile';

interface DashboardLayoutProps {
  children: React.ReactNode;
  user: {
    id: string;
    email?: string;
  };
  tenantId: string;
}

export default function DashboardLayout({ children, user, tenantId }: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [notifications, setNotifications] = useState<CaseEvent[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // createClient() returns a stub when the runtime config is missing, which is a
  // render-time fact rather than something to discover inside an effect.
  const clientUnavailable = !supabase?.from;
  const clientError = clientUnavailable || loadFailed;

  const loadNotifications = useCallback(async () => {
    if (clientUnavailable) return;

    try {
      const { data, error } = await supabase
        .from('case_event')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('type', 'notification')
        .eq('assigned_entity', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error loading notifications:', error);
        return;
      }

      setNotifications(data || []);
    } catch (err) {
      console.error('Failed to load notifications:', err);
      setLoadFailed(true);
    }
  }, [supabase, clientUnavailable, tenantId, user.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!showNotifications) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNotifications(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showNotifications]);

  const handleSignOut = async () => {
    try {
      if (supabase?.auth?.signOut) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.error('Sign out error:', err);
    }
    router.push('/login');
    router.refresh();
  };

  const markAsRead = async (notificationId: number) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, { method: 'POST' });
      if (!response.ok) {
        throw new Error('Request failed');
      }
      setNotifications(notifications.filter(n => n.id !== notificationId));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleClearCache = () => {
    // Clear all caches and reload
    const reloadUrl = '/login?_cache_cleared=' + Date.now();

    const doReload = () => {
      globalThis.location.href = reloadUrl;
    };

    if (typeof caches !== 'undefined') {
      caches.keys().then(names => {
        Promise.all(names.map(name => caches.delete(name))).then(doReload);
      });
    } else {
      doReload();
    }
  };

  const unreadCount = notifications.length;

  return (
    <div className="min-h-screen bg-gray-2">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      {/* Cache Error Banner */}
      {clientError && (
        <div className="bg-warning-lighter border-b border-yellow-20v px-4 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-ink mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-sm text-ink">
                There may be a connection issue. If you experience problems, please clear your browser cache.
              </span>
            </div>
            <button
              onClick={handleClearCache}
              className="ml-4 px-3 py-1 text-xs font-medium text-ink bg-warning-lighter rounded-sm hover:bg-warning"
            >
              Clear cache and reload
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-primary-dark text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-8">
              <Link href="/dashboard" className="flex items-center space-x-3 text-xl font-bold text-white">
                <LogoTile />
                <span>Review Works</span>
              </Link>
              <nav aria-label="Main" className="hidden md:flex space-x-4">
                <Link
                  href="/dashboard"
                  aria-current={pathname === '/dashboard' ? 'page' : undefined}
                  className={`px-3 py-2 rounded-md text-sm font-medium ${
                    pathname === '/dashboard'
                      ? 'bg-white text-primary-dark'
                      : 'text-white hover:bg-primary'
                  }`}
                >
                  Dashboard
                </Link>
                <Link
                  href="/cases"
                  aria-current={pathname.startsWith('/case') || pathname.startsWith('/step') ? 'page' : undefined}
                  className={`px-3 py-2 rounded-md text-sm font-medium ${
                    pathname.startsWith('/case') || pathname.startsWith('/step')
                      ? 'bg-white text-primary-dark'
                      : 'text-white hover:bg-primary'
                  }`}
                >
                  Cases
                </Link>
              </nav>
            </div>

            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifications(!showNotifications)}
                  aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                  aria-expanded={showNotifications}
                  aria-controls="notifications-panel"
                  className="relative p-2 text-white hover:text-primary-light"
                >
                  <svg
                    aria-hidden="true"
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                  {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-error-dark rounded-full">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div id="notifications-panel" className="absolute right-0 mt-2 w-80 bg-white text-ink rounded-lg shadow-raised border border-base-lighter z-50">
                    <div className="p-4 border-b border-base-lighter">
                      <h2 className="text-sm font-bold text-ink">Notifications</h2>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-sm text-base-dark text-center">
                          No new notifications
                        </div>
                      ) : (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className="p-4 border-b border-base-lighter hover:bg-base-lightest"
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <p className="text-sm font-medium text-ink">
                                  {notification.name}
                                </p>
                                <p className="text-sm text-base-dark mt-1">
                                  {notification.description}
                                </p>
                                <p className="text-xs text-base mt-1">
                                  {new Date(notification.created_at).toLocaleString()}
                                </p>
                              </div>
                              <button
                                onClick={() => markAsRead(notification.id)}
                                className="ml-2 text-xs text-primary hover:text-primary-dark"
                              >
                                Mark read
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User menu */}
              <div className="flex items-center space-x-3">
                <span className="text-sm text-white">{user.email}</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-sm text-white underline hover:text-primary-light"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main id="main-content" tabIndex={-1} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
