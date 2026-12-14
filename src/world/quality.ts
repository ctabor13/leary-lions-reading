import { createContext, useContext } from 'react';

/** How much the world draws. Starts high; a slow Chromebook steps down automatically. */
export type Tier = 'high' | 'medium' | 'low';

export const QualityContext = createContext<Tier>('high');
export const useTier = () => useContext(QualityContext);

/** Pick a number for the current tier. */
export const byTier = (t: Tier, high: number, medium: number, low: number) => (t === 'high' ? high : t === 'medium' ? medium : low);
