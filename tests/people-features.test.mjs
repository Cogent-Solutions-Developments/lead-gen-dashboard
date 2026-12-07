import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(resolve(root, relativePath), "utf8");
}

const peopleUtils = await import(pathToFileURL(resolve(root, "lib/peopleUtils.ts")).href);

test("notification helpers preserve records and update unread state", () => {
  const readAt = "2026-07-21T10:00:00.000Z";
  const records = [
    { id: "one", isRead: false, title: "One" },
    { id: "two", isRead: false, title: "Two" },
  ];
  const oneRead = peopleUtils.markOneNotificationRead(records, "one", readAt);
  assert.equal(oneRead[0].isRead, true);
  assert.equal(oneRead[0].readAt, readAt);
  assert.equal(oneRead[1].isRead, false);
  assert.equal(records[0].isRead, false, "optimistic state is immutable");
  assert.ok(peopleUtils.markEveryNotificationRead(records, readAt).every((item) => item.readAt === readAt));
});

test("read notifications leave every notification UI use case after 24 hours", () => {
  const now = new Date("2026-07-22T12:00:00.000Z");
  const records = [
    { id: "unread-old", type: "system_update", isRead: false, readAt: "2026-07-01T00:00:00.000Z" },
    { id: "recent-agenda", type: "event_agenda_uploaded", isRead: true, readAt: "2026-07-21T12:00:01.000Z" },
    { id: "expired-inquiry", type: "event_inquiry", isRead: true, readAt: "2026-07-21T12:00:00.000Z" },
    { id: "expired-birthday", type: "member_birthday", isRead: true, readAt: "2026-07-20T11:59:59.000Z" },
    { id: "legacy-read", type: "system_update", isRead: true, readAt: null },
  ];

  assert.deepEqual(
    peopleUtils.notificationsWithinReadRetention(records, now).map((item) => item.id),
    ["unread-old", "recent-agenda", "legacy-read"],
  );
  assert.equal(
    peopleUtils.millisecondsUntilNextReadNotificationExpiry([records[1]], now),
    1000,
  );
});

test("notification helpers retain operational history but keep birthdays on the current local day", () => {
  const today = new Date(2026, 6, 21, 10, 0, 0);
  const yesterday = new Date(2026, 6, 20, 10, 0, 0);
  const dateKey = peopleUtils.localCalendarDateKey(today);
  const records = [
    { id: "today-system", type: "system_update", createdAt: today.toISOString() },
    { id: "old-system", type: "system_update", createdAt: yesterday.toISOString() },
    { id: "today-birthday", type: "birthday_wish", occurrenceDate: dateKey, createdAt: yesterday.toISOString() },
  ];

  assert.deepEqual(
    peopleUtils.notificationsForCalendarDate(records, dateKey).map((item) => item.id),
    ["today-system", "old-system", "today-birthday"],
  );
  assert.ok(peopleUtils.millisecondsUntilNextLocalDay(today) > 0);
});

test("notification center covers loading, unread count, empty, retry, mark-one, mark-all and pagination", () => {
  const source = read("components/notifications/NotificationCenter.tsx");
  assert.match(source, /listNotifications/);
  assert.match(source, /unreadCount > 99/);
  assert.match(source, /markNotificationRead\(notification\.id, controller\.signal\)/);
  assert.match(source, /markAllNotificationsRead\(controller\.signal\)/);
  assert.match(source, /You’re all caught up/);
  assert.match(source, /Notifications unavailable/);
  assert.match(source, />Retry</);
  assert.match(source, /hasMore[\s\S]*Load more/);
  assert.match(source, /birthday_wish/);
  assert.match(source, /Birthday: \{subjectName\}/);
  assert.match(source, /Updates from your workspace/);
  assert.match(source, /MessageSquareDot/);
  assert.match(source, /PartyPopper/);
  assert.match(source, /event_inquiry/);
  assert.match(source, /View inquiry details/);
  assert.match(source, /Open CS Database/);
  assert.match(source, /event_agenda_uploaded/);
  assert.match(source, /Download agenda/);
  assert.match(source, /event_speaker_list_uploaded/);
  assert.match(source, /Download speaker list/);
  assert.match(source, /event_delegate_list_uploaded/);
  assert.match(source, /Download delegate list/);
  assert.match(source, /downloadEventDocumentFile/);
  assert.doesNotMatch(source, /A birthday wish for you/);
  assert.doesNotMatch(source, /Birthday updates from your team/);
  assert.match(source, /millisecondsUntilNextLocalDay/);
  assert.match(source, /millisecondsUntilNextReadNotificationExpiry/);
  assert.match(source, /notificationsWithinReadRetention/);
  assert.match(source, /nextNotificationOffsetRef/);
});

test("notification trigger follows the Pro inbox pattern without overlapping page headers", () => {
  const source = read("components/notifications/NotificationCenter.tsx");
  assert.match(source, /import \{[^}]*Inbox[^}]*\} from "lucide-react"/);
  assert.match(source, /fixed bottom-4 right-3/);
  assert.match(source, /absolute bottom-full right-0 mb-3/);
  assert.doesNotMatch(source, /fixed right-4 top-4/);
});

test("notification polling and stale requests are cleaned up on unmount/logout", () => {
  const center = read("components/notifications/NotificationCenter.tsx");
  const shell = read("components/layout/AppShell.tsx");
  assert.match(center, /setInterval\(\(\) => void load\(\), NOTIFICATION_POLL_MS\)/);
  assert.match(center, /if \(open\) void load\(\)/);
  assert.match(center, /window\.clearInterval\(interval\)/);
  assert.match(center, /requestRef\.current\?\.abort\(\)/);
  assert.match(shell, /if \(!session\)/);
  assert.match(shell, /<NotificationCenter key=\{session\.user\.id\} sessionKey=\{session\.user\.id\}/);
});

test("client access only exists inside user and role management", () => {
  const shell = read("components/layout/AdminPanelShell.tsx");
  const dashboard = read("app/admin/page.tsx");
  const users = read("app/admin/users/page.tsx");

  assert.doesNotMatch(shell, /href: "\/admin\/client-access"/);
  assert.doesNotMatch(dashboard, /href: "\/admin\/client-access"/);
  assert.match(users, /type AdminUsersTab = "users" \| "add-user" \| "client-access"/);
  assert.match(users, /id: "client-access" as const, label: "Client Access"/);
  assert.match(users, /activeTab === "client-access"/);
});

test("people endpoints stay centralized and authentication remains shell-controlled", () => {
  const api = read("lib/peopleApi.ts");
  const shell = read("components/layout/AppShell.tsx");
  assert.match(api, /\/api\/me\/notifications/);
  assert.match(api, /type PeopleNotificationType = string/);
  assert.match(api, /apiClient/);
  assert.match(shell, /fetchCurrentAuthUser/);
  assert.match(shell, /clearAuthSession\(\)/);
  assert.match(shell, /router\.replace\("\/sign-in"\)/);
});
