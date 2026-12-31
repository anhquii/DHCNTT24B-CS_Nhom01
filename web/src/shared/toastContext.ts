import { createContext, useContext } from 'react';

export type Tone = 'info' | 'success' | 'warning' | 'error';

export interface ToastApi {
  show: (message: string, tone?: Tone) => void;
}

export const ToastContext = createContext<ToastApi>({ show: () => undefined });

export const useToast = () => useContext(ToastContext);
