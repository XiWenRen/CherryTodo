import { useState, useEffect, useCallback } from 'react';
import { AppSettings, AppTheme } from '../types';
import {
  DEFAULT_POKEMON_VOICE_LOCALE,
  normalizePokemonVoiceLocale,
  setPokemonVoiceLocale,
} from '../i18n/pokemonVoice';

export const STORAGE_KEY_SETTINGS = 'jev_minimal_todo_settings_v1';

export type ThemeIconKey = 'moon' | 'sun' | 'sunrise' | 'cloud';

export const THEMES: { id: AppTheme; label: string; icon: ThemeIconKey }[] = [
  { id: 'obsidian', label: '墨黑', icon: 'moon' },
  { id: 'paper', label: '素白', icon: 'sun' },
  { id: 'sand', label: '暖杏', icon: 'sunrise' },
  { id: 'mist', label: '月灰', icon: 'cloud' }
];

export function useAppSettings() {
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        const endpoint = (!parsed.jevEndpoint || parsed.jevEndpoint.includes('ai-gateway.vercel.sh'))
          ? 'https://api.typesafe.ai/v1/systemone'
          : parsed.jevEndpoint;
        const migratedGeminiModel =
          parsed.geminiModel === 'gemini-2.5-flash-lite'
            ? 'gemini-3.5-flash-lite'
            : parsed.geminiModel === 'gemini-2.5-flash'
              ? 'gemini-3.5-flash'
              : (parsed.geminiModel || 'gemini-3.5-flash-lite');
        return {
          theme: 'obsidian',
          aiProvider: 'auto',
          geminiApiKey: '',
          llmBaseUrl: '',
          llmApiKey: '',
          llmModel: '',
          ...parsed,
          geminiModel: migratedGeminiModel,
          jevEndpoint: endpoint,
          jevApiKey: parsed.jevApiKey || (import.meta.env.VITE_JEV_API_KEY as string) || '',
          allowFallback: parsed.allowFallback ?? false,
          pokemonVoiceLocale: normalizePokemonVoiceLocale(parsed.pokemonVoiceLocale)
        };
      }
    } catch (e) {
      console.warn('Error reading settings from storage:', e);
    }
    return {
      aiProvider: 'auto',
      geminiModel: 'gemini-3.5-flash-lite',
      geminiApiKey: '',
      llmBaseUrl: '',
      llmApiKey: '',
      llmModel: '',
      jevApiKey: (import.meta.env.VITE_JEV_API_KEY as string) || '',
      jevEndpoint: 'https://api.typesafe.ai/v1/systemone',
      autoCleanupEnabled: true,
      autoCleanupDays: 5,
      widgetWidth: 'compact',
      showCompleted: true,
      theme: 'obsidian',
      allowFallback: false,
      pokemonVoiceLocale: DEFAULT_POKEMON_VOICE_LOCALE
    };
  });

  // Sync theme with document & body for consistent full-screen background
  useEffect(() => {
    const currentTheme = settings.theme || 'obsidian';
    document.documentElement.setAttribute('data-theme', currentTheme);
    document.body.setAttribute('data-theme', currentTheme);
  }, [settings.theme]);

  // Sync i18n Pokémon voice locale preference
  useEffect(() => {
    const resolved = setPokemonVoiceLocale(settings.pokemonVoiceLocale);
    document.documentElement.setAttribute('data-pokemon-voice-locale', resolved);
  }, [settings.pokemonVoiceLocale]);

  // Save settings to localStorage
  const handleSaveSettings = useCallback((newSettings: AppSettings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(newSettings));
    } catch (e) {
      console.warn('Error saving settings:', e);
    }
  }, []);

  // Quick theme cycle
  const handleNextTheme = useCallback(() => {
    const currentIndex = THEMES.findIndex(t => t.id === settings.theme);
    const nextTheme = THEMES[(currentIndex + 1) % THEMES.length].id;
    handleSaveSettings({
      ...settings,
      theme: nextTheme
    });
  }, [settings, handleSaveSettings]);

  return {
    settings,
    setSettings,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    handleSaveSettings,
    handleNextTheme,
    themes: THEMES
  };
}
