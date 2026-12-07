import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const Colors = {
  primary: '#2563EB',
  success: '#10B981',
  gray: '#6B7280',
  grayDark: '#111827',
  grayLight: '#F3F4F6',
  white: '#FFFFFF',
};

export default function EmailVerifiedScreen() {
  const handleContinue = () => {
    // If we have a session, this might redirect to role selection or home
    // safely redirect to sign in or role selection check
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="checkmark-circle-outline" size={64} color={Colors.success} />
        </View>

        <Text style={styles.title}>Email Verified!</Text>
        <Text style={styles.description}>
          Thank you for verifying your email address. Your account is now fully active.
        </Text>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleContinue}
        >
          <Text style={styles.primaryBtnText}>Continue to App</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  content: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.success + '10', // Low opacity
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.grayDark,
    marginBottom: 16,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: Colors.gray,
    textAlign: 'center',
    marginBottom: 48,
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
});
