import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'error';
export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
  duration: number;
}
let nextId = 0;

export const useToastStore = create<{
  queue: ToastMessage[];
  show: (message: string, tone?: ToastTone, duration?: number) => number;
  dismiss: (id: number) => void;
}>((set) => ({
  queue: [],
  show: (message, tone = 'info', duration = 3200) => {
    const id = ++nextId;
    set(({ queue }) => ({ queue: [...queue, { id, message, tone, duration }] }));
    return id;
  },
  dismiss: (id) => set(({ queue }) => ({ queue: queue.filter((entry) => entry.id !== id) })),
}));
