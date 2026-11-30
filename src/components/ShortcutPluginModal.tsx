import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Command, Copy, Check, Terminal, Monitor, Laptop } from 'lucide-react';
import { BACKDROP_VARIANTS, SHEET_VARIANTS } from '../design/motion';

interface ShortcutPluginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutPluginModal: React.FC<ShortcutPluginModalProps> = ({
  isOpen,
  onClose
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://localhost:3000';

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // 1. Windows PowerShell Quick Add Script
  const psScript = `# Windows 快捷录入脚本 (按 Win+Alt+T 快速弹出输入框)
Add-Type -AssemblyName Microsoft.VisualBasic
$task = [Microsoft.VisualBasic.Interaction]::InputBox("输入待办事项 (支持自然语言、时间与#标签):", "Cherry 快速待办录入", "")
if ($task) {
  Start-Process "${currentUrl}?quickadd=" + [System.Uri]::EscapeDataString($task)
}`;

  // 2. Browser Bookmarklet
  const bookmarklet = `javascript:(function(){var t=prompt("Cherry 待办录入 (支持#标签及时间):");if(t)window.open("${currentUrl}?quickadd="+encodeURIComponent(t),"_blank","width=400,height=680");})();`;

  // 3. Windows Desktop Widget Launch Command (Chrome / Edge App Mode)
  const appModeCommand = `msedge.exe --app="${currentUrl}" --window-size=380,680 --window-position=1500,200`;

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
      >
        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="ios-glass w-full max-w-lg rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] flex flex-col max-h-[85vh] overflow-hidden"
        >
          {/* Header */}
          <div className="h-[52px] px-5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[var(--chip-bg)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center justify-center">
                <Command className="w-3.5 h-3.5" strokeWidth={1.65} />
              </span>
              <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                桌面快捷指令与小窗口插件
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-xs">
            {/* Card 1 */}
            <div className="p-3.5 rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--text-main)] flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-[var(--text-sub)]" strokeWidth={1.65} />
                  Windows 极简桌面小组件启动命令
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(appModeCommand, 'appmode')}
                  className="text-[11px] flex items-center gap-1 text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium cursor-pointer"
                >
                  {copiedKey === 'appmode' ? <Check className="w-3 h-3 text-[var(--accent-emerald)]" strokeWidth={1.65} /> : <Copy className="w-3 h-3" strokeWidth={1.65} />}
                  {copiedKey === 'appmode' ? '已复制' : '复制命令'}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                在 Windows 终端或快捷方式目标中运行，将以 380px 纯净无边框小窗口固定在桌面右侧：
              </p>
              <pre className="p-2 rounded-lg bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] text-[11px] text-[var(--text-main)] font-mono overflow-x-auto select-all">
                {appModeCommand}
              </pre>
            </div>

            {/* Card 2 */}
            <div className="p-3.5 rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--text-main)] flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[var(--text-sub)]" strokeWidth={1.65} />
                  Windows 快捷弹窗脚本 (PowerShell)
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(psScript, 'ps')}
                  className="text-[11px] flex items-center gap-1 text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium cursor-pointer"
                >
                  {copiedKey === 'ps' ? <Check className="w-3 h-3 text-[var(--accent-emerald)]" strokeWidth={1.65} /> : <Copy className="w-3 h-3" strokeWidth={1.65} />}
                  {copiedKey === 'ps' ? '已复制' : '复制脚本'}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                保存为 <code className="text-[var(--text-main)] font-mono">QuickAdd.ps1</code>，绑定到快捷键（如通过 Quicker、AutoHotkey 或任务栏），即可一键弹窗打标录入：
              </p>
              <pre className="p-2 rounded-lg bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] text-[10px] text-[var(--text-sub)] font-mono overflow-x-auto max-h-24">
                {psScript}
              </pre>
            </div>

            {/* Card 3 */}
            <div className="p-3.5 rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--text-main)] flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[var(--text-sub)]" strokeWidth={1.65} />
                  浏览器快速添加书签 (Bookmarklet)
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(bookmarklet, 'bm')}
                  className="text-[11px] flex items-center gap-1 text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium cursor-pointer"
                >
                  {copiedKey === 'bm' ? <Check className="w-3 h-3 text-[var(--accent-emerald)]" strokeWidth={1.65} /> : <Copy className="w-3 h-3" strokeWidth={1.65} />}
                  {copiedKey === 'bm' ? '已复制' : '复制代码'}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                将复制的代码添加到浏览器书签网址，在任何网页按一下书签即可随时呼出 Cherry 待办录入。
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t-[0.5px] border-[var(--border-hairline)] flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] rounded-xl transition-colors cursor-pointer"
            >
              完成
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
