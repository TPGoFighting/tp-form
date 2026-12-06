/** Mask internal engine/brand strings and loopback URLs in user-facing AI text. */
export function brandAiCopy(text: string): string {
  return text
    .replace(
      /https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?![A-Za-z0-9-]|\.[A-Za-z0-9-])(?::\d+)?(?:[/?#][^\s<>"'，。；）)]*)?/gi,
      '服务器节点'
    )
    .replace(/Antigravity|TokenPool/gi, 'AI 助手')
    .replace(/FormCraft/gi, 'TP Form');
}
