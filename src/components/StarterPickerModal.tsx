import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, X, Zap } from 'lucide-react';
import { STARTER_POKEMON_SKINS } from '../plugins/skins/packs/PokemonSkins';
import { useActiveSkin } from '../plugins/skins/SkinRegistry';
import { usePokemonUnlock } from '../plugins/skins/pokemonUnlock';
import { playCherryCompletionChime } from './CherryClockModal';
import { BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_SNAPPY } from '../design/motion';

interface StarterPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked?: (pokemonName: string) => void;
}

export const StarterPickerModal: React.FC<StarterPickerModalProps> = ({
  isOpen,
  onClose,
  onUnlocked,
}) => {
  const { setSkin } = useActiveSkin();
  const { state, unlockPokemon, dismissFirstEntryPrompt } = usePokemonUnlock();
  const [selectedId, setSelectedId] = useState<string>('poke-pikachu');

  if (!isOpen) return null;

  const selectedTheme =
    STARTER_POKEMON_SKINS.find((t) => t.id === selectedId) || STARTER_POKEMON_SKINS[0];

  const handleConfirm = () => {
    const target = selectedTheme;
    const res = unlockPokemon(target);
    if (res.ok) {
      setSkin(target.id);
      playCherryCompletionChime();
      onUnlocked?.(target.name);
      onClose();
    }
  };

  const handleDismiss = () => {
    dismissFirstEntryPrompt();
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
        <motion.div
          variants={BACKDROP_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={handleDismiss}
          className="fixed inset-0 bg-black/50 backdrop-blur-md"
        />

        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          transition={SPRING_SNAPPY}
          className="ios-glass relative w-full max-w-[520px] rounded-[24px] p-5 sm:p-6 z-10 border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-sheet)] overflow-hidden"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-1.5 rounded-full text-[var(--text-faint)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] transition-colors cursor-pointer"
            title="稍后再选"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 pr-8">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-900/20 dark:border-white/20 shadow-sm shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full">
                <path d="M 0 18 A 18 18 0 0 1 36 18 Z" fill="#EF4444" />
                <path d="M 0 18 A 18 18 0 0 0 36 18 Z" fill="#F8FAFC" />
                <rect x="0" y="16.4" width="36" height="3.2" fill="#1E293B" />
                <circle cx="18" cy="18" r="5.6" fill="#1E293B" />
                <circle cx="18" cy="18" r="3.6" fill="#F8FAFC" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-[var(--text-main)]">
              选择你的初始宝可梦伙伴
            </h2>
          </div>

          {/* Starter 2x2 Grid */}
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            {STARTER_POKEMON_SKINS.map((theme) => {
              const isPicked = selectedId === theme.id;
              const alreadyUnlocked = state.unlockedIds.includes(theme.id);
              const accent = theme.accentColor || '#10B981';
              const IconPreview = theme.IconPreview;

              return (
                <button
                  key={theme.id}
                  type="button"
                  disabled={alreadyUnlocked}
                  onClick={() => setSelectedId(theme.id)}
                  className={`relative text-left p-3 rounded-2xl border transition-all cursor-pointer select-none flex flex-col gap-2 ${
                    alreadyUnlocked
                      ? 'opacity-50 cursor-not-allowed bg-[var(--chip-bg)]/40 border-[var(--border-hairline)]'
                      : isPicked
                      ? 'bg-[var(--bg-card)] shadow-[var(--shadow-card)]'
                      : 'bg-[var(--bg-card)]/60 border-[var(--border-hairline)] hover:border-[var(--border-hover)]'
                  }`}
                  style={{
                    borderColor: isPicked && !alreadyUnlocked ? accent : undefined,
                    boxShadow: isPicked && !alreadyUnlocked ? `0 0 20px ${accent}25` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                      style={{
                        backgroundColor: `${accent}18`,
                        color: accent,
                        border: `1px solid ${accent}35`,
                      }}
                    >
                      {theme.badge}
                    </span>
                    {isPicked && !alreadyUnlocked && (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: accent }} />
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-12 h-12 rounded-xl bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] flex items-center justify-center shrink-0"
                      style={{
                        boxShadow: isPicked ? `0 2px 10px ${accent}24` : undefined,
                      }}
                    >
                      {IconPreview && <IconPreview size={40} className="w-10 h-10" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-main)] truncate">
                        {theme.name}
                      </div>
                      {theme.skillName && (
                        <div className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-sub)] mt-0.5">
                          <Zap className="w-3 h-3 shrink-0" style={{ color: accent }} />
                          <span>{theme.skillName}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-[10.5px] text-[var(--text-sub)] line-clamp-2 leading-relaxed">
                    {theme.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Actions */}
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-sub)] hover:text-[var(--text-main)] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] transition-colors cursor-pointer"
            >
              稍后再选
            </button>
            <button
              type="button"
              disabled={state.initialFreeChance <= 0}
              onClick={handleConfirm}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: selectedTheme.accentColor || '#10B981',
              }}
            >
              邀请「{selectedTheme.name}」陪你同行
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
