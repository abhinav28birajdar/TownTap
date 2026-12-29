/**
 * SUBSCRIPTIONS & MEMBERSHIPS SCREEN
 * Browse, subscribe to, and manage subscription plans
 */

import React, { useState } from 'react';
import { View, ScrollView, Text, TouchableOpacity } from 'react-native';
import { useSubscriptions } from '@/hooks/use-enhanced-services';
import { SubscriptionPlanCard } from '@/components/enhanced-service-components';

export default function SubscriptionsScreen({ userId }: { userId: string }) {
  const { plans, activeSubscriptions, loading, getAvailablePlans } = useSubscriptions(userId);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [businessId] = useState('biz1');

  React.useEffect(() => {
    getAvailablePlans(businessId);
  }, [businessId, getAvailablePlans]);

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* ACTIVE SUBSCRIPTIONS */}
      {activeSubscriptions.length > 0 && (
        <View className="px-4 pt-4 pb-6">
          <Text className="text-lg font-bold mb-4">Active Memberships</Text>

          {activeSubscriptions.map((sub: any, idx: number) => (
            <View key={idx} className="bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl p-4 mb-3 text-white">
              <View className="flex-row items-start justify-between mb-3">
                <View>
                  <Text className="text-sm opacity-90">Current Plan</Text>
                  <Text className="text-xl font-bold">{sub.planId}</Text>
                </View>
                <View className="bg-white bg-opacity-20 rounded-full px-3 py-1">
                  <Text className="text-xs font-semibold">Active</Text>
                </View>
              </View>

              <View className="mb-3 pb-3 border-t border-white border-opacity-30">
                <Text className="text-sm opacity-90 mt-2">Valid Until</Text>
                <Text className="font-semibold">
                  {new Date(sub.nextBillingDate).toLocaleDateString()}
                </Text>
              </View>

              <View className="flex-row gap-2">
                <TouchableOpacity className="flex-1 bg-white bg-opacity-20 rounded-lg py-2 items-center">
                  <Text className="text-white font-semibold text-sm">Pause</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-1 bg-white bg-opacity-20 rounded-lg py-2 items-center">
                  <Text className="text-white font-semibold text-sm">Manage</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* AVAILABLE PLANS */}
      <View className="px-4 pb-6">
        <Text className="text-lg font-bold mb-4">
          {activeSubscriptions.length > 0 ? 'More Plans' : 'Subscription Plans'}
        </Text>

        {loading ? (
          <View className="items-center py-8">
            <Text className="text-gray-600">Loading plans...</Text>
          </View>
        ) : (
          plans.map((plan: any) => (
            <SubscriptionPlanCard
              key={plan.id}
              plan={plan}
              isSelected={selectedPlan === plan.id}
              onSelect={() => setSelectedPlan(plan.id)}
            />
          ))
        )}

        {/* CTA BUTTON */}
        {selectedPlan && (
          <View className="mt-4">
            <TouchableOpacity className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl py-4 items-center">
              <Text className="text-white font-bold text-lg">Subscribe Now</Text>
              <Text className="text-white text-xs opacity-90 mt-1">
                Renews monthly. Cancel anytime.
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* BENEFITS SECTION */}
      <View className="px-4 pb-6 bg-blue-50 rounded-2xl mx-4">
        <Text className="text-lg font-bold mb-4 mt-4">Why Subscribe?</Text>

        <View className="gap-3">
          {[
            { icon: '⭐', title: 'Exclusive Benefits', desc: 'Get discounts & priority access' },
            { icon: '🎁', title: 'Special Rewards', desc: 'Earn points on every purchase' },
            { icon: '🚀', title: 'VIP Support', desc: 'Dedicated customer support' },
            { icon: '💰', title: 'Save Money', desc: 'Up to 30% on regular prices' },
          ].map((benefit, idx) => (
            <View key={idx} className="flex-row items-start gap-3">
              <Text className="text-2xl">{benefit.icon}</Text>
              <View className="flex-1">
                <Text className="font-semibold text-gray-800">{benefit.title}</Text>
                <Text className="text-sm text-gray-600">{benefit.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* FAQ */}
      <View className="px-4 pb-10">
        <Text className="text-lg font-bold mb-4 mt-6">FAQs</Text>

        <View className="gap-3">
          {[
            { q: 'Can I cancel anytime?', a: 'Yes, cancel your subscription anytime.' },
            { q: 'When will I be charged?', a: 'On your renewal date each month.' },
            { q: 'Do I get a free trial?', a: 'First 7 days free on select plans.' },
          ].map((faq, idx) => (
            <View key={idx} className="bg-white rounded-lg p-3">
              <Text className="font-semibold text-gray-800 mb-1">{faq.q}</Text>
              <Text className="text-sm text-gray-600">{faq.a}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
