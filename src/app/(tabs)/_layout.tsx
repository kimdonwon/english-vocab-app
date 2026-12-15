import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { FloatingDockTabBar } from '../../design-system/components/FloatingDockTabBar';

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => (
        <FloatingDockTabBar
          {...props}
          onPressAdd={() => router.push('/words/form')}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: '학습' }} />
      <Tabs.Screen name="vocab" options={{ title: '단어장' }} />
      <Tabs.Screen name="reader" options={{ title: '읽기' }} />
      <Tabs.Screen name="settings" options={{ title: '설정' }} />
    </Tabs>
  );
}
