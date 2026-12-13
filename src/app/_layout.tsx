import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useThemeColors } from '../design-system/tokens/colors';
import { typography } from '../design-system/tokens/typography';
import { BackupService } from '../domain/ports/BackupService';
import { ExampleGenerator } from '../domain/ports/ExampleGenerator';
import { SettingsService } from '../domain/ports/SettingsService';
import { TtsService } from '../domain/ports/TtsService';
import { WordRepository } from '../domain/ports/WordRepository';
import { ManualExampleStub } from '../infrastructure/ai/ManualExampleStub';
import { FileBackupService } from '../infrastructure/backup/FileBackupService';
import { getDatabase } from '../infrastructure/database/sqliteClient';
import { SqliteSettingsService } from '../infrastructure/database/SqliteSettingsService';
import { SqliteWordRepository } from '../infrastructure/database/SqliteWordRepository';
import { ExpoTtsService } from '../infrastructure/speech/ExpoTtsService';

export interface AppServices {
  wordRepository: WordRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  exampleGenerator: ExampleGenerator;
  backupService: BackupService;
}

const ServicesContext = createContext<AppServices | null>(null);

export function useAppServices(): AppServices {
  const ctx = useContext(ServicesContext);
  if (!ctx) {
    throw new Error('useAppServices must be used inside RootLayout');
  }
  return ctx;
}

export default function RootLayout() {
  const colors = useThemeColors();
  const [services, setServices] = useState<AppServices | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = await getDatabase();
        const wordRepository = new SqliteWordRepository(db);
        const ttsService = new ExpoTtsService();
        const settingsService = new SqliteSettingsService();
        await Promise.all([ttsService.loadSavedRate(), settingsService.load()]);
        const exampleGenerator = new ManualExampleStub();
        const backupService = new FileBackupService();

        if (active) {
          setServices({
            wordRepository,
            ttsService,
            settingsService,
            exampleGenerator,
            backupService,
          });
        }
      } catch (err) {
        if (active) {
          setInitError(
            err instanceof Error ? err.message : '데이터베이스 초기화 중 오류가 발생했습니다.'
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        {initError ? (
          <View style={[styles.center, { backgroundColor: colors.background }]}>
            <Text style={[typography.titleMedium, { color: colors.danger }]}>초기화 오류</Text>
            <Text style={[typography.body, { color: colors.textSecondary, marginTop: 8 }]}>
              {initError}
            </Text>
          </View>
        ) : !services ? (
          <View style={[styles.center, { backgroundColor: colors.background }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.body, { color: colors.textSecondary, marginTop: 12 }]}>
              단어장을 준비하고 있습니다...
            </Text>
          </View>
        ) : (
          <ServicesContext.Provider value={services}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            />
          </ServicesContext.Provider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});
