export type RootTabName =
  | 'Conversation'
  | 'AiChat'
  | 'Home'
  | 'Vocab'
  | 'Quests'
  | 'Field';

export function resolveNotificationRoute(data: unknown): RootTabName | null {
  if (!data || typeof data !== 'object') return null;
  const type = (data as { type?: unknown }).type;
  if (typeof type !== 'string') return null;
  if (type === 'evening_quest' || type === 'streak_saver') return 'Quests';
  if (type === 'morning_phrase') return 'Vocab';
  if (type === 'quota_warning') return 'Home';
  return null;
}

export interface NotificationDispatcherDeps {
  isReady: () => boolean;
  navigate: (route: RootTabName) => void;
}

export function createNotificationResponseRouter(deps: NotificationDispatcherDeps) {
  const handledIds = new Set<string>();
  let pendingRoute: RootTabName | null = null;

  const handleResponse = (response: any) => {
    if (!response) return;
    const notifId = response?.notification?.request?.identifier;
    if (notifId && handledIds.has(notifId)) return;

    const target = resolveNotificationRoute(response?.notification?.request?.content?.data);
    if (!target) return;

    if (notifId) {
      handledIds.add(notifId);
    }

    if (deps.isReady()) {
      deps.navigate(target);
    } else {
      pendingRoute = target;
    }
  };

  const flushPendingRoute = () => {
    if (pendingRoute && deps.isReady()) {
      const target = pendingRoute;
      pendingRoute = null;
      deps.navigate(target);
    }
  };

  return {
    handleResponse,
    flushPendingRoute,
    getPendingRoute: () => pendingRoute,
  };
}
