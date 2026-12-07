import { ChatbotWidget } from '@/components/ai/ChatbotWidget';
import { Stack } from 'expo-router';
import { View } from 'react-native';

export default function CustomerLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: true,
                  }}
      />
      <ChatbotWidget />
    </View>
  );
}
