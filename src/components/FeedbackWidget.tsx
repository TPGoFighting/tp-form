import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquarePlus, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../core/api.ts';
import { SPRING_SNAPPY } from './ui/motion.ts';

export function FeedbackWidget({ formId, hidden = false }: { formId?: string; hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.sendFeedback({
        formId,
        rating,
        comment,
        context: { viewport: `${window.innerWidth}x${window.innerHeight}` },
      });
      toast.success('感谢你的体验反馈');
      setComment('');
      setRating(5);
      setOpen(false);
    } catch {
      toast.error('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (hidden) return null;

  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-40 md:bottom-4">
      <AnimatePresence mode="wait">
        {open ? (
          <motion.form
            key="feedback-card"
            onSubmit={submit}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING_SNAPPY}
            className="tp-glass-heavy w-72 origin-bottom-right rounded-2xl border border-[#BFD3EE]/70 p-4 text-[#121A2B]"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-7 shrink-0 overflow-hidden rounded-full border border-[#BFD3EE]/80 bg-[#EEF3FA] shadow-xs">
                  <img
                    src="/brand/frosted/creator-tablet.webp"
                    alt="TP"
                    width={28}
                    height={28}
                    className="h-full w-full scale-125 object-cover object-[52%_22%]"
                  />
                </span>
                <span className="text-xs font-semibold text-[#121A2B]">体验反馈</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭反馈面板"
                className="grid size-11 place-items-center rounded-lg text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B] sm:size-7"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mb-2.5 flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} 分`}
                  className="grid size-11 place-items-center rounded-lg transition-transform active:scale-90 sm:size-7"
                >
                  <Star
                    className={`h-4 w-4 ${n <= rating ? 'fill-[#2563EB] text-[#2563EB]' : 'text-[#CBD5E1]'}`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="输入反馈…"
              className="w-full rounded-xl border border-[#BFD3EE]/80 bg-white/80 p-2.5 text-base text-[#121A2B] placeholder:text-[#64748B] transition-colors focus:border-[#3B82F6] focus:bg-white focus:ring-4 focus:ring-[#3B82F6]/12 focus:outline-none sm:text-xs"
            />
            <button
              type="submit"
              disabled={submitting}
              className="tp-btn-primary mt-2.5 min-h-[44px] w-full rounded-xl text-xs font-medium disabled:opacity-50 sm:min-h-0 sm:h-9"
            >
              {submitting ? '发送中…' : '发送'}
            </button>
          </motion.form>
        ) : (
          <motion.button
            key="feedback-trigger"
            type="button"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => setOpen(true)}
            aria-label="产品体验反馈"
            className="tp-glass flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#121A2B] transition-[border-color,color,transform] duration-150 hover:border-[#3B82F6]/80 hover:text-[#1D4ED8] active:scale-95 sm:min-h-0 sm:h-9"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">反馈</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
