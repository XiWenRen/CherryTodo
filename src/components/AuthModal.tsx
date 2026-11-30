import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  User, 
  Lock, 
  KeyRound, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  LogIn, 
  UserPlus, 
  LogOut 
} from 'lucide-react';
import { AuthUser, loginUser, registerUser } from '../utils/auth';
import { BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_SNAPPY } from '../design/motion';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser | null;
  onAuthSuccess: (user: AuthUser) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onAuthSuccess,
  onLogout
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setErrorMessage('请输入用户名');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('密码长度至少为 6 个字符');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setErrorMessage('两次输入的密码不一致');
      return;
    }

    setIsLoading(true);

    try {
      if (mode === 'login') {
        const res = await loginUser(cleanUsername, password);
        if (!res.success || !res.user) {
          setErrorMessage(res.error || '登录失败，请检查用户名或密码');
          return;
        }
        setSuccessMessage('登录成功，已切换至您的专属数据空间');
        setTimeout(() => {
          setIsSwitchingAccount(false);
          onAuthSuccess(res.user!);
          onClose();
        }, 500);
      } else {
        const res = await registerUser(cleanUsername, password);
        if (!res.success || !res.user) {
          setErrorMessage(res.error || '注册失败，可能用户名已存在');
          return;
        }
        setSuccessMessage('注册成功，专属个人云存储空间已就绪');
        setTimeout(() => {
          setIsSwitchingAccount(false);
          onAuthSuccess(res.user!);
          onClose();
        }, 500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || '网络通信异常');
    } finally {
      setIsLoading(false);
    }
  };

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
          className="ios-glass w-full max-w-sm rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="h-[52px] px-5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[var(--chip-bg)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center justify-center">
                <User className="w-3.5 h-3.5" strokeWidth={1.65} />
              </span>
              <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                {currentUser && !isSwitchingAccount ? '用户账号管理' : (mode === 'login' ? '登录个人账号' : '注册专属账号')}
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

          <div className="px-5">

        {/* If already logged in and not explicitly switching accounts */}
        {currentUser && !isSwitchingAccount ? (
          <div className="py-5 space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2">
              <div className="flex items-center gap-2 text-[var(--text-main)] font-semibold text-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>当前登录: {currentUser.username}</span>
              </div>
              <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                您的待办事项已绑定至此账号，受专属隔离保护，仅您本人可查看与编辑。
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsSwitchingAccount(true);
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className="w-full py-2 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>切换其他账号 / 重新登录</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setIsSwitchingAccount(true);
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>退出当前账号</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2 px-4 rounded-lg bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border border-[var(--border-subtle)] text-xs font-medium transition-colors"
                >
                  返回
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Login / Register Form */
          <form onSubmit={handleSubmit} className="py-3.5 space-y-3.5 text-xs">
            {currentUser && isSwitchingAccount && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--chip-bg)] border border-[var(--chip-border)] flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-sub)] truncate">
                  当前: <strong>{currentUser.username}</strong> (切换中)
                </span>
                <button
                  type="button"
                  onClick={() => setIsSwitchingAccount(false)}
                  className="text-[var(--text-main)] hover:underline shrink-0 ml-2 font-medium"
                >
                  取消切换
                </button>
              </div>
            )}

            {/* Mode Switcher Tabs */}
            <div className="p-[3px] rounded-[12px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] flex items-center relative">
              {(['login', 'register'] as const).map((m) => {
                const isActive = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      setErrorMessage(null);
                    }}
                    className={`relative flex-1 py-1.5 rounded-[9px] text-[12px] leading-[16px] tracking-[-0.01em] transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[var(--text-main)] font-semibold'
                        : 'text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="auth-mode-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]"
                      />
                    )}
                    <span className="relative z-10">{m === 'login' ? '登录账号' : '注册新用户'}</span>
                  </button>
                );
              })}
            </div>

            {/* Username Input */}
            <div className="space-y-1">
              <label className="block text-[var(--text-main)] font-medium">用户名</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="例如: alex 或 pm_zhang"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-lg pl-8 pr-3 py-2 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--accent-bg)]"
                />
                <User className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1">
              <label className="block text-[var(--text-main)] font-medium">密码</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="至少 6 位密码"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-lg pl-8 pr-3 py-2 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--accent-bg)]"
                />
                <Lock className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
              </div>
            </div>

            {/* Confirm Password (Register mode only) */}
            {mode === 'register' && (
              <div className="space-y-1">
                <label className="block text-[var(--text-main)] font-medium">确认密码</label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="再次输入密码确认"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-lg pl-8 pr-3 py-2 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--accent-bg)]"
                  />
                  <KeyRound className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
                </div>
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-[11px] flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Success Message */}
            {successMessage && (
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-[11px] flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>正在处理...</span>
                  </>
                ) : mode === 'login' ? (
                  <>
                    <LogIn className="w-3.5 h-3.5" />
                    <span>立即登录</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>立即注册</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
          </div>
      </motion.div>
    </motion.div>
    </AnimatePresence>
  );
};
