import { type HeaderBarAction } from './HeaderBar';

/** The ERP header action set — opt-in variant (Envoy omits these). */
export const ERP_HEADER_ACTIONS: HeaderBarAction[] = [
  { id: 'create', icon: 'add', label: 'Quick create' },
  { id: 'help', icon: 'help-outline', label: 'Help' },
  { id: 'inbox', icon: 'inbox-outline', label: 'Inbox' },
];
