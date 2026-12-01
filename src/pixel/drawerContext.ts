'use client';

import { createContext } from 'react';

export interface DrawerContextValue {
  ariaLabelledBy?: string;
}

/** Shared by Drawer and PushDrawer, so DrawerHeader labels either panel. */
export const DrawerContext = createContext<DrawerContextValue | null>(null);
