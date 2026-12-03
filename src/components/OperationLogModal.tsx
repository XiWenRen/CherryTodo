import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ScrollText, 
  X, 
  Sparkles, 
  PlusCircle, 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Clock, 
  ChevronRight, 
  Layers, 
  Database,
  Loader2
} from 'lucide-react';
import { OperationLogItem, OperationType } from '../types/operationLog';
import { 
  getOperationLogs, 
  saveOperationLogs,
  clearOperationLogs, 
  fetchOperationLogsFromCloud,
  batchSyncOperationLogsToCloud
} from '../utils/operationLog';
import { TaskSnapshotModal } from './TaskSnapshotModal';
import { BACKDROP_VARIANTS, SHEET_VARIANTS } from '../design/motion';

interface OperationLogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OperationLogModal: React.FC<OperationLogModalProps> = ({
  isOpen,
  onClose
}) => {
  const [logs, setLogs] = useState<OperationLogItem[]>([]);
  const [selectedLog, setSelectedLog] = useState<OperationLogItem | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [storageMode, setStorageMode] = useState<'cloud' | 'local'>('local');

  // Load logs on open and fetch from cloud DB if available
  const loadLogs = useCallback(async () => {
    // 1. Instant render from local cache
    const localLogs = getOperationLogs();
    setLogs(localLogs);

    // 2. Fetch latest from database
    setIsSyncing(true);
    try {
      const res = await fetchOperationLogsFromCloud();
      if (res.configured && res.authenticated) {
        setStorageMode('cloud');
        if (res.logs && res.logs.length > 0) {
          setLogs(res.logs);
          saveOperationLogs(res.logs);
        } else if (localLogs.length > 0) {
          // Cloud empty but local has items -> sync local to cloud
          await batchSyncOperationLogsToCloud(localLogs);
        }
      } else {
        setStorageMode('local');
      }
    } catch (e) {
      console.warn('Failed to load cloud logs:', e);
      setStorageMode('local');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadLogs();
    }
  }, [isOpen, loadLogs]);

  if (!isOpen) return null;

  const handleClear = async () => {
    if (window.confirm('确定要清空所有历史操作记录吗？该操作将同步清理云端数据库中的对应记录。')) {
      clearOperationLogs();
      setLogs([]);
    }
  };

  const formatLogTime = (ts: number) => {
    const d = new Date(ts);
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    const h = d.getHours().toString().padStart(2, '0');
    const min = d.getMinutes().toString().padStart(2, '0');
    const s = d.getSeconds().toString().padStart(2, '0');
    return `${m}-${day} ${h}:${min}:${s}`;
  };

  const getLogIcon = (type: OperationType) => {
    switch (type) {
      case 'jev_auto_organize':
      case 'jev_daily_evolve':
      case 'recurring_flow':
        return (
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-sm shadow-cyan-500/20 shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
        );
      case 'task_create':
      case 'batch_split':
        return (
          <div className="w-7 h-7 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-400 shrink-0">
            <PlusCircle className="w-3.5 h-3.5" />
          </div>
        );
      case 'task_complete':
        return (
          <div className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
        );
      case 'task_uncomplete':
        return (
          <div className="w-7 h-7 rounded-xl bg-zinc-500/15 border border-zinc-500/25 flex items-center justify-center text-zinc-400 shrink-0">
            <Circle className="w-3.5 h-3.5" />
          </div>
        );
      case 'task_delete':
        return (
          <div className="w-7 h-7 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
            <Trash2 className="w-3.5 h-3.5" />
          </div>
        );
      case 'gesture_organize':
      case 'task_defer':
        return (
          <div className="w-7 h-7 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-400 shrink-0">
            <Clock className="w-3.5 h-3.5" />
          </div>
        );
      default:
        return (
          <div className="w-7 h-7 rounded-xl bg-zinc-500/15 border border-zinc-500/25 flex items-center justify-center text-zinc-400 shrink-0">
            <Layers className="w-3.5 h-3.5" />
          </div>
        );
    }
  };

  return (
    <>
      <AnimatePresence>
        <motion.div
          variants={BACKDROP_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-[125] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-md"
        >
          {/* Modal Container */}
          <motion.div
            variants={SHEET_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="ios-glass relative w-full max-w-lg rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] flex flex-col max-h-[85vh] overflow-hidden text-[var(--text-main)]"
          >
            {/* Header */}
            <div className="h-[52px] px-5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-sky-500/12 border-[0.5px] border-sky-500/25 flex items-center justify-center text-[var(--accent-sky)] shrink-0">
                  <ScrollText className="w-3.5 h-3.5" strokeWidth={1.65} />
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)] truncate">
                    操作记录与决策日志
                  </h3>
                  {storageMode === 'cloud' ? (
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-[var(--accent-emerald)] border-[0.5px] border-emerald-500/20 shrink-0">
                      <Database className="w-2.5 h-2.5" strokeWidth={1.65} />
                      云端
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--chip-bg)] text-[var(--text-sub)] border-[0.5px] border-[var(--border-hairline)] shrink-0">
                      本地
                    </span>
                  )}
                  {isSyncing && (
                    <Loader2 className="w-3 h-3 text-[var(--accent-sky)] animate-spin shrink-0" strokeWidth={1.65} />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-7 px-2 rounded-full hover:bg-rose-500/10 text-[var(--text-faint)] hover:text-[var(--accent-cherry)] transition-colors text-xs flex items-center gap-1 cursor-pointer"
                    title="清空记录"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.65} />
                    <span className="text-[11px] hidden sm:inline">清空</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  title="关闭"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.65} />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="p-4 overflow-y-auto space-y-2 flex-1 min-h-[220px]">
              {logs.length === 0 ? (
                <div className="text-center py-12 text-xs text-[var(--text-faint)] space-y-2">
                  <ScrollText className="w-8 h-8 mx-auto opacity-30" strokeWidth={1.5} />
                  <div>暂无操作历史记录</div>
                  <div className="text-[11px]">您的待办操作和 Cherry 自动整理结果将自动按用户维度保存至数据库</div>
                </div>
              ) : (
                logs.map(log => (
                  <div
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="p-3 rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)]/70 hover:bg-[var(--bg-card)] hover:border-[var(--border-hover)] transition-all cursor-pointer flex items-center justify-between group shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {getLogIcon(log.type)}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--text-main)] truncate">
                            {log.title}
                          </span>
                          <span className="text-[10px] text-[var(--text-faint)] tabular-nums shrink-0">
                            {formatLogTime(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-sub)] truncate mt-0.5 max-w-[280px] sm:max-w-sm">
                          {log.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--chip-bg)] text-[var(--text-sub)] border-[0.5px] border-[var(--border-hairline)] tabular-nums">
                        {log.affectedCount} 项
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-faint)] group-hover:text-[var(--text-main)] group-hover:translate-x-0.5 transition-all" strokeWidth={1.65} />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0 text-xs">
              <span className="text-[11px] text-[var(--text-faint)] tabular-nums">
                共记录 {logs.length} 次操作
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-xs font-medium text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] transition-colors cursor-pointer"
              >
                关闭
              </button>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Task Snapshot Drilldown Modal */}
      {selectedLog && (
        <TaskSnapshotModal
          isOpen={!!selectedLog}
          onClose={() => setSelectedLog(null)}
          title={selectedLog.title}
          description={selectedLog.description}
          timestamp={selectedLog.timestamp}
          tasks={selectedLog.taskSnapshots}
        />
      )}
    </>
  );
};
