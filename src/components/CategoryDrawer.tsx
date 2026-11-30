import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Command, 
  CloudCheck,
  HardDrive,
  User,
  ShieldCheck,
  Settings,
  Maximize2,
  Smartphone,
  Palette,
  ListPlus,
  ScrollText,
  Moon,
  Sun,
  Sunrise,
  Cloud
} from 'lucide-react';
import { TaskItem, AppTheme } from '../types';
import { AuthUser } from '../utils/auth';
import { CherryIcon } from './CherryIcon';
import { SPRING_FLUID, BACKDROP_VARIANTS } from '../design/motion';
import { THEMES, ThemeIconKey } from '../hooks/useAppSettings';

interface CategoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  allTags: string[];
  filterTag: string | null;
  onSelectTag: (tag: string | null) => void;
  currentUser: AuthUser | null;
  isCloudConfigured: boolean;
  currentTheme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  onOpenSettings: () => void;
  isCompactMode: boolean;
  onToggleCompactMode: () => void;
  onOpenAuth: () => void;
  onOpenOperationLogs: () => void;
  onOpenBatchSplit?: () => void;
  onOpenShortcuts: () => void;
  onResetSampleData: () => void;
  staleCount: number;
}

const renderThemeIcon = (iconKey: ThemeIconKey) => {
  switch (iconKey) {
    case 'moon':
      return <Moon className="w-3.5 h-3.5 stroke-[1.65]" />;
    case 'sun':
      return <Sun className="w-3.5 h-3.5 stroke-[1.65]" />;
    case 'sunrise':
      return <Sunrise className="w-3.5 h-3.5 stroke-[1.65]" />;
    case 'cloud':
      return <Cloud className="w-3.5 h-3.5 stroke-[1.65]" />;
  }
};

export const CategoryDrawer: React.FC<CategoryDrawerProps> = ({
  isOpen,
  onClose,
  allTags,
  filterTag,
  onSelectTag,
  currentUser,
  isCloudConfigured,
  currentTheme,
  onSelectTheme,
  onOpenSettings,
  isCompactMode,
  onToggleCompactMode,
  onOpenAuth,
  onOpenOperationLogs,
  onOpenBatchSplit,
  onOpenShortcuts
}) => {

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <motion.div
            variants={BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-md"
          />

          {/* Slide-out Drawer Panel */}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={SPRING_FLUID}
            className="relative w-80 max-w-[85vw] h-full acrylic-drawer flex flex-col justify-between p-4 z-10 select-none overflow-y-auto"
          >
            {/* Top Section */}
            <div>
              {/* Header with App Logo & Close Button */}
              <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b-[0.5px] border-[var(--border-hairline)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[10px] bg-[var(--accent-cherry-subtle)] border-[0.5px] border-[var(--accent-cherry)]/25 text-[var(--accent-cherry)] flex items-center justify-center select-none">
                    <CherryIcon size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                        CherryTodo
                      </h2>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--chip-bg)] text-[var(--accent-sky)] border-[0.5px] border-[var(--border-hairline)]">
                        Jev 核心
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-faint)] flex items-center gap-1 mt-0.5">
                      <span>极简快速录入</span>
                      <span>·</span>
                      <span>秒级自动分类</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors cursor-pointer"
                  title="关闭菜单"
                >
                  <X className="w-3.5 h-3.5 stroke-[1.65]" />
                </button>
              </div>

              {/* User Account / Cloud Sync Pill */}
              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full p-2.5 rounded-[14px] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-[var(--chip-bg)] flex items-center justify-center shrink-0">
                      {currentUser ? (
                        <ShieldCheck className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-emerald)]" />
                      ) : (
                        <User className="w-3.5 h-3.5 stroke-[1.65] text-[var(--text-faint)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[var(--text-main)] truncate">
                        {currentUser ? currentUser.username : '游客模式 (点击登录)'}
                      </div>
                      <div className="text-[11px] text-[var(--text-faint)] flex items-center gap-1 mt-0.5">
                        {isCloudConfigured && currentUser ? (
                          <>
                            <CloudCheck className="w-3 h-3 stroke-[1.65] text-[var(--accent-emerald)]" />
                            <span>云端同步已就绪</span>
                          </>
                        ) : (
                          <>
                            <HardDrive className="w-3 h-3 stroke-[1.65]" />
                            <span>本地私有存储</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--text-faint)] font-medium">
                    {currentUser ? '账号' : '登录'}
                  </span>
                </button>
              </div>

              {/* Theme Selector */}
              <div className="mb-4">
                <div className="px-1.5 pb-1.5 flex items-center justify-between text-[11px] font-medium text-[var(--text-faint)]">
                  <span className="flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 stroke-[1.65]" />
                    <span>主题风格</span>
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {THEMES.map(t => {
                    const isSelected = currentTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className={`py-2 px-1 rounded-[12px] text-center transition-all border-[0.5px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-transparent font-semibold shadow-[var(--shadow-card)]'
                            : 'bg-[var(--bg-card)] text-[var(--text-sub)] border-[var(--border-hairline)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        <span className="leading-none flex items-center justify-center">
                          {renderThemeIcon(t.icon)}
                        </span>
                        <span className="text-[11px] leading-none">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tag Filters Section */}
              {allTags.length > 0 && (
                <div className="mb-4">
                  <div className="px-1.5 pb-1.5 flex items-center justify-between text-[11px] font-medium text-[var(--text-faint)]">
                    <span>标签筛选</span>
                    {filterTag && (
                      <button
                        type="button"
                        onClick={() => onSelectTag(null)}
                        className="text-[11px] text-[var(--text-main)] hover:underline cursor-pointer"
                      >
                        清除筛选
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectTag(null)}
                      className={`text-[11px] px-2.5 py-1 rounded-[9px] border-[0.5px] transition-colors cursor-pointer ${
                        filterTag === null
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-transparent font-medium'
                          : 'bg-[var(--bg-card)] text-[var(--text-sub)] border-[var(--border-hairline)] hover:bg-[var(--bg-card-hover)]'
                      }`}
                    >
                      全部
                    </button>
                    {allTags.map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => onSelectTag(filterTag === tag ? null : tag)}
                        className={`text-[11px] px-2.5 py-1 rounded-[9px] border-[0.5px] transition-colors cursor-pointer ${
                          filterTag === tag
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-transparent font-medium'
                            : 'bg-[var(--bg-card)] text-[var(--text-sub)] border-[var(--border-hairline)] hover:bg-[var(--bg-card-hover)]'
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Grouped iOS Settings Rows */}
              <div>
                <div className="px-1.5 pb-1.5 text-[11px] font-medium text-[var(--text-faint)]">
                  工具与设置
                </div>
                <div className="rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] divide-y-[0.5px] divide-[var(--border-hairline)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOperationLogs();
                    }}
                    className="w-full px-3 py-2.5 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] flex items-center justify-between text-xs transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <ScrollText className="w-4 h-4 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>操作记录与日志</span>
                    </span>
                    <span className="text-[11px] text-[var(--text-faint)]">
                      查看全部
                    </span>
                  </button>

                  {onOpenBatchSplit && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBatchSplit();
                      }}
                      className="w-full px-3 py-2.5 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] flex items-center justify-between text-xs transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <ListPlus className="w-4 h-4 stroke-[1.65] text-[var(--accent-indigo)]" />
                        <span>Cherry 批量拆分录入</span>
                      </span>
                      <span className="text-[11px] text-[var(--text-faint)]">长文本</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShortcuts();
                    }}
                    className="w-full px-3 py-2.5 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] flex items-center gap-2.5 text-xs transition-colors cursor-pointer"
                  >
                    <Command className="w-4 h-4 stroke-[1.65] text-[var(--accent-amber)]" />
                    <span>桌面快捷指令</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleCompactMode();
                    }}
                    className="w-full px-3 py-2.5 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] flex items-center justify-between text-xs transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {isCompactMode ? (
                        <Maximize2 className="w-4 h-4 stroke-[1.65] text-[var(--text-sub)]" />
                      ) : (
                        <Smartphone className="w-4 h-4 stroke-[1.65] text-[var(--text-sub)]" />
                      )}
                      <span>{isCompactMode ? '切换宽屏视图' : '切换紧凑小组件'}</span>
                    </span>
                    <span className="text-[11px] text-[var(--text-faint)] tabular-nums">
                      {isCompactMode ? '紧凑' : '宽屏'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="w-full px-3 py-2.5 hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] flex items-center gap-2.5 text-xs transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 stroke-[1.65] text-[var(--text-sub)]" />
                    <span>偏好与设置</span>
                  </button>
                </div>
              </div>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
