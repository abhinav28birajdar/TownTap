/**
 * BOOKINGS & RESERVATIONS SCREEN
 * View, create, and manage bookings
 */

import {
    BookingCard,
    TimeSlotGrid,
} from "@/components/enhanced-service-components";
import { useBookings } from "@/hooks/use-enhanced-services";
import React, { useState } from "react";
import {
    ScrollView,
    Text,
    TouchableOpacity,
    View
} from "react-native";

export default function BookingsScreen({ userId }: { userId: string }) {
  const { bookings, availableSlots, loading, getTimeSlots, createBooking } =
    useBookings(userId);
  const [selectedDate, setSelectedDate] = useState<Date>(
    new Date(Date.now() + 24 * 60 * 60 * 1000),
  );
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const [showBookingForm, setShowBookingForm] = useState(false);

  const handleDateSelect = (days: number) => {
    const newDate = new Date();
    newDate.setDate(newDate.getDate() + days);
    setSelectedDate(newDate);
    getTimeSlots("biz1", "svc1", newDate);
  };

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* UPCOMING BOOKINGS */}
      <View className="px-4 pt-4 pb-6">
        <Text className="text-lg font-bold mb-4">Upcoming Bookings</Text>

        {bookings.length > 0 ? (
          bookings.map((booking: any, idx: number) => (
            <BookingCard key={idx} booking={booking} />
          ))
        ) : (
          <View className="bg-blue-50 rounded-lg p-4 items-center">
            <Text className="text-blue-800">No upcoming bookings</Text>
            <TouchableOpacity
              onPress={() => setShowBookingForm(true)}
              className="mt-3 bg-blue-500 rounded-lg px-4 py-2"
            >
              <Text className="text-white font-semibold">Create Booking</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* BOOKING FORM */}
      {showBookingForm && (
        <View className="mx-4 mb-6 bg-white rounded-xl p-4 border border-blue-200">
          <View className="flex-row justify-between mb-4">
            <Text className="text-lg font-bold">New Booking</Text>
            <TouchableOpacity onPress={() => setShowBookingForm(false)}>
              <Text className="text-2xl text-gray-400">✕</Text>
            </TouchableOpacity>
          </View>

          {/* DATE SELECTOR */}
          <Text className="font-semibold mb-3">Select Date</Text>
          <View className="flex-row gap-2 mb-4">
            {[1, 2, 3, 4, 5].map((day) => {
              const date = new Date();
              date.setDate(date.getDate() + day);
              const isSelected =
                selectedDate?.toDateString() === date.toDateString();

              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => handleDateSelect(day)}
                  className={`flex-1 py-2 rounded-lg items-center border ${
                    isSelected
                      ? "bg-blue-500 border-blue-600"
                      : "bg-gray-100 border-gray-300"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${isSelected ? "text-white" : "text-gray-700"}`}
                  >
                    {date.toLocaleDateString("en-US", { weekday: "short" })}
                  </Text>
                  <Text
                    className={`text-sm font-bold ${isSelected ? "text-white" : "text-gray-900"}`}
                  >
                    {date.getDate()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* TIME SLOT SELECTOR */}
          <Text className="font-semibold mb-3">Select Time</Text>
          <TimeSlotGrid
            slots={availableSlots}
            onSelect={setSelectedSlot}
            selected={selectedSlot}
          />

          {/* ACTION BUTTONS */}
          <View className="flex-row gap-2 mt-4">
            <TouchableOpacity
              onPress={() => setShowBookingForm(false)}
              className="flex-1 bg-gray-200 rounded-lg py-3 items-center"
            >
              <Text className="font-semibold text-gray-700">Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                if (selectedSlot) {
                  await createBooking({
                    userId,
                    businessId: "biz1",
                    serviceId: "svc1",
                    timeSlotId: selectedSlot.id,
                    date: selectedDate,
                    startTime: selectedSlot.startTime,
                    endTime: selectedSlot.endTime,
                    customerName: "User",
                    customerPhone: "+91 9876543210",
                  });
                  setShowBookingForm(false);
                }
              }}
              className="flex-1 bg-blue-500 rounded-lg py-3 items-center"
            >
              <Text className="font-semibold text-white">Confirm Booking</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* POPULAR SERVICES */}
      <View className="px-4 pb-6">
        <Text className="text-lg font-bold mb-4">Popular Services</Text>
        <View className="gap-3">
          {[
            { name: "Hair Cut", price: 400, duration: 30 },
            { name: "Hair Spa", price: 1200, duration: 60 },
            { name: "Gym Session", price: 300, duration: 60 },
          ].map((service, idx) => (
            <TouchableOpacity
              key={idx}
              onPress={() => setShowBookingForm(true)}
              className="bg-white rounded-lg p-4 flex-row items-center justify-between"
            >
              <View>
                <Text className="font-semibold">{service.name}</Text>
                <Text className="text-sm text-gray-600">
                  {service.duration} mins
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-bold">₹{service.price}</Text>
                <Text className="text-xs text-blue-600">Book Now →</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
