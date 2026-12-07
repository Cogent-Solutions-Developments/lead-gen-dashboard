import { apiClient } from "@/lib/apiClient";

export type PeopleNotificationType = string;

export type PeopleNotification = {
  id: string;
  type: PeopleNotificationType;
  title: string;
  message: string;
  subjectUserId: string | null;
  occurrenceDate: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
};

export type NotificationListResponse = {
  notifications: PeopleNotification[];
  unreadCount: number;
  pagination: {
    limit: number;
    offset: number;
    hasMore: boolean;
  };
};

export async function listNotifications(options: {
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
} = {}) {
  const { data } = await apiClient.get<NotificationListResponse>("/api/me/notifications", {
    params: {
      unreadOnly: options.unreadOnly ?? false,
      limit: options.limit ?? 50,
      offset: options.offset ?? 0,
    },
    signal: options.signal,
  });
  return data;
}

export async function markNotificationRead(notificationId: string, signal?: AbortSignal) {
  const { data } = await apiClient.patch<PeopleNotification>(
    `/api/me/notifications/${encodeURIComponent(notificationId)}/read`,
    undefined,
    { signal }
  );
  return data;
}

export async function markAllNotificationsRead(signal?: AbortSignal) {
  const { data } = await apiClient.post<unknown>("/api/me/notifications/read-all", undefined, { signal });
  return data;
}
