import React, { useMemo } from 'react';
import { Streamdown, type Components } from 'streamdown';
import { cjk } from '@streamdown/cjk';
import 'streamdown/styles.css';
import { prefersReducedMotion } from '../ui/motion.ts';

const STREAMDOWN_PLUGINS = { cjk };

const STREAMDOWN_COMPONENTS: Components = {
  p: ({ children }) => <p className="mb-2 leading-relaxed text-[#121A2B] last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-4 text-[#121A2B] last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-4 text-[#121A2B] last:mb-0">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-[#0F172A]">{children}</strong>,
  code: ({ children }) => (
    <code className="rounded-md border border-[#BFD3EE]/70 bg-[#EFF6FF]/85 px-1.5 py-0.5 font-mono text-[11px] text-[#1D4ED8]">
      {children}
    </code>
  ),
  h1: ({ children }) => <h3 className="mb-1.5 text-xs font-bold text-[#0F172A]">{children}</h3>,
  h2: ({ children }) => <h4 className="mb-1.5 text-xs font-bold text-[#0F172A]">{children}</h4>,
  h3: ({ children }) => <h5 className="mb-1 text-xs font-semibold text-[#0F172A]">{children}</h5>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 rounded-r-lg border-l-2 border-[#3B82F6] bg-[#EFF6FF]/45 py-1 pr-2 pl-2.5 text-[#475569]">
      {children}
    </blockquote>
  ),
};

export const MarkdownReply = React.memo(function MarkdownReply({
  content,
  isStreaming = false,
}: {
  content: string;
  isStreaming?: boolean;
}) {
  const animatedConfig = useMemo(
    () =>
      prefersReducedMotion()
        ? false
        : ({
            animation: 'blurIn',
            duration: 210,
            easing: 'ease-out',
            sep: 'word',
            stagger: 16,
            maxBacklogMs: 260,
          } as const),
    []
  );

  if (!content && !isStreaming) return null;

  return (
    <div className="tp-streamdown text-xs leading-relaxed text-[#121A2B]">
      <Streamdown
        mode={isStreaming ? 'streaming' : 'static'}
        animated={animatedConfig}
        isAnimating={isStreaming}
        caret={isStreaming ? 'circle' : undefined}
        plugins={STREAMDOWN_PLUGINS}
        parseIncompleteMarkdown
        controls={false}
        components={STREAMDOWN_COMPONENTS}
      >
        {content}
      </Streamdown>
    </div>
  );
});
