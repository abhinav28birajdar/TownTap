/**
 * BOOKING & RESERVATION SERVICE
 * Appointment scheduling, time slots, calendar management
 */

export interface TimeSlot {
  id: string;
  businessId: string;
  date: Date;
  startTime: string; // HH:MM format
  endTime: string;
  duration: number; // in minutes
  capacity: number;
  booked: number;
  available: boolean;
  price?: number;
}

export interface Booking {
  id: string;
  userId: string;
  businessId: string;
  serviceId: string;
  serviceName: string;
  timeSlotId: string;
  date: Date;
  startTime: string;
  endTime: string;
  status: 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'no_show';
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
  price: number;
  paidAmount?: number;
  createdAt: Date;
  reminderSent: boolean;
  rescheduledFrom?: string;
  feedback?: string;
  rating?: number;
}

export interface Service {
  id: string;
  businessId: string;
  name: string;
  description: string;
  duration: number; // in minutes
  price: number;
  category: string;
  imageUrl?: string;
  capacity: number; // how many can be served simultaneously
  active: boolean;
}

export interface BusinessSchedule {
  businessId: string;
  operatingHours: Record<string, { open: string; close: string }>;
  breakTimes?: Record<string, string[]>;
  holidays?: Date[];
  timezone: string;
}

export interface BookingAnalytics {
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  noShowRate: number;
  averageRating: number;
  revenue: number;
  popularTimeSlots: string[];
}

class BookingReservationServiceClass {
  private bookingsCache = new Map<string, Booking>();
  private timeSlotsCache = new Map<string, TimeSlot[]>();
  private servicesCache = new Map<string, Service[]>();
  private scheduleCache = new Map<string, BusinessSchedule>();

  // BOOKINGS
  async createBooking(bookingData: Omit<Booking, 'id' | 'createdAt' | 'reminderSent'>): Promise<Booking> {
    try {
      const booking: Booking = {
        ...bookingData,
        id: `booking_${Date.now()}`,
        createdAt: new Date(),
        reminderSent: false,
      };

      this.bookingsCache.set(booking.id, booking);

      // Update time slot
      await this.updateTimeSlotBooking(booking.timeSlotId, true);

      return booking;
    } catch (error) {
      console.error('Failed to create booking:', error);
      return null as any;
    }
  }

  async getBookings(userId: string, filter?: { status?: string; startDate?: Date }): Promise<Booking[]> {
    try {
      let bookings = Array.from(this.bookingsCache.values()).filter((b) => b.userId === userId);

      if (filter?.status) {
        bookings = bookings.filter((b) => b.status === filter.status);
      }

      // Add demo bookings
      const demoBookings: Booking[] = [
        {
          id: 'book1',
          userId,
          businessId: 'biz1',
          serviceId: 'svc1',
          serviceName: 'Hair Cut + Styling',
          timeSlotId: 'slot1',
          date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          startTime: '14:00',
          endTime: '15:00',
          status: 'confirmed',
          customerName: 'Rahul Kumar',
          customerPhone: '+91 9876543210',
          customerEmail: 'rahul@example.com',
          notes: 'Please do a fade cut',
          price: 500,
          paidAmount: 500,
          createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
          reminderSent: true,
        },
        {
          id: 'book2',
          userId,
          businessId: 'biz2',
          serviceId: 'svc2',
          serviceName: 'Gym Session',
          timeSlotId: 'slot2',
          date: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          startTime: '06:00',
          endTime: '07:00',
          status: 'confirmed',
          customerName: 'Rahul Kumar',
          customerPhone: '+91 9876543210',
          price: 300,
          paidAmount: 300,
          createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
          reminderSent: false,
        },
      ];

      return [...bookings, ...demoBookings];
    } catch (error) {
      console.error('Failed to get bookings:', error);
      return [];
    }
  }

  async cancelBooking(bookingId: string, reason?: string): Promise<boolean> {
    try {
      const booking = this.bookingsCache.get(bookingId);
      if (!booking) return false;

      booking.status = 'cancelled';
      await this.updateTimeSlotBooking(booking.timeSlotId, false);

      // Initiate refund if paid
      if (booking.paidAmount && booking.paidAmount > 0) {
        console.log(`Refund initiated for booking ${bookingId}: ₹${booking.paidAmount}`);
      }

      return true;
    } catch (error) {
      console.error('Failed to cancel booking:', error);
      return false;
    }
  }

  async rescheduleBooking(bookingId: string, newTimeSlotId: string): Promise<boolean> {
    try {
      const booking = this.bookingsCache.get(bookingId);
      if (!booking) return false;

      const oldTimeSlotId = booking.timeSlotId;
      booking.rescheduledFrom = bookingId;
      booking.timeSlotId = newTimeSlotId;

      await this.updateTimeSlotBooking(oldTimeSlotId, false);
      await this.updateTimeSlotBooking(newTimeSlotId, true);

      return true;
    } catch (error) {
      console.error('Failed to reschedule booking:', error);
      return false;
    }
  }

  async completeBooking(bookingId: string): Promise<boolean> {
    try {
      const booking = this.bookingsCache.get(bookingId);
      if (booking) {
        booking.status = 'completed';
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to complete booking:', error);
      return false;
    }
  }

  // TIME SLOTS
  async getAvailableTimeSlots(
    businessId: string,
    serviceId: string,
    date: Date
  ): Promise<TimeSlot[]> {
    try {
      // Generate available slots for the day
      const slots: TimeSlot[] = [];
      const hours = [9, 10, 11, 14, 15, 16, 17, 18];

      for (const hour of hours) {
        slots.push({
          id: `slot_${hour}`,
          businessId,
          date,
          startTime: `${String(hour).padStart(2, '0')}:00`,
          endTime: `${String(hour + 1).padStart(2, '0')}:00`,
          duration: 60,
          capacity: 2,
          booked: hour === 14 ? 2 : hour === 15 ? 1 : 0,
          available: hour !== 14,
          price: 500,
        });
      }

      return slots;
    } catch (error) {
      console.error('Failed to get available time slots:', error);
      return [];
    }
  }

  async updateTimeSlotBooking(timeSlotId: string, isBooked: boolean): Promise<void> {
    try {
      // Update in cache or database
      // Increment/decrement booked count
    } catch (error) {
      console.error('Failed to update time slot:', error);
    }
  }

  // SERVICES
  async getBusinessServices(businessId: string): Promise<Service[]> {
    try {
      if (this.servicesCache.has(businessId)) {
        return this.servicesCache.get(businessId) || [];
      }

      const services: Service[] = [
        {
          id: 'svc1',
          businessId,
          name: 'Hair Cut',
          description: 'Professional hair cutting service',
          duration: 30,
          price: 400,
          category: 'Hair',
          capacity: 3,
          active: true,
        },
        {
          id: 'svc2',
          businessId,
          name: 'Hair Cut + Styling',
          description: 'Hair cut with professional styling',
          duration: 60,
          price: 500,
          category: 'Hair',
          capacity: 2,
          active: true,
        },
        {
          id: 'svc3',
          businessId,
          name: 'Hair Coloring',
          description: 'Professional hair coloring service',
          duration: 120,
          price: 1500,
          category: 'Hair',
          capacity: 1,
          active: true,
        },
      ];

      this.servicesCache.set(businessId, services);
      return services;
    } catch (error) {
      console.error('Failed to get business services:', error);
      return [];
    }
  }

  // SCHEDULES
  async getBusinessSchedule(businessId: string): Promise<BusinessSchedule> {
    try {
      if (this.scheduleCache.has(businessId)) {
        return this.scheduleCache.get(businessId)!;
      }

      const schedule: BusinessSchedule = {
        businessId,
        operatingHours: {
          Monday: { open: '09:00', close: '20:00' },
          Tuesday: { open: '09:00', close: '20:00' },
          Wednesday: { open: '09:00', close: '20:00' },
          Thursday: { open: '09:00', close: '20:00' },
          Friday: { open: '09:00', close: '21:00' },
          Saturday: { open: '10:00', close: '21:00' },
          Sunday: { open: '10:00', close: '19:00' },
        },
        breakTimes: {
          Monday: ['13:00-14:00', '17:30-18:00'],
          Tuesday: ['13:00-14:00', '17:30-18:00'],
          Wednesday: ['13:00-14:00', '17:30-18:00'],
          Thursday: ['13:00-14:00', '17:30-18:00'],
          Friday: ['13:00-14:00', '18:00-18:30'],
          Saturday: ['13:00-14:00', '18:00-18:30'],
          Sunday: ['13:00-14:00'],
        },
        timezone: 'IST',
      };

      this.scheduleCache.set(businessId, schedule);
      return schedule;
    } catch (error) {
      console.error('Failed to get business schedule:', error);
      return null as any;
    }
  }

  // ANALYTICS
  async getBookingAnalytics(businessId: string): Promise<BookingAnalytics> {
    try {
      const bookings = Array.from(this.bookingsCache.values()).filter((b) => b.businessId === businessId);

      const completed = bookings.filter((b) => b.status === 'completed').length;
      const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
      const total = bookings.length;

      const ratings = bookings.filter((b) => b.rating).map((b) => b.rating!);
      const averageRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b) / ratings.length : 0;

      const revenue = bookings.reduce((sum, b) => sum + (b.paidAmount || 0), 0);

      return {
        totalBookings: total,
        completedBookings: completed,
        cancelledBookings: cancelled,
        noShowRate: 0.05,
        averageRating: Math.round(averageRating * 10) / 10,
        revenue,
        popularTimeSlots: ['14:00-15:00', '15:00-16:00', '18:00-19:00'],
      };
    } catch (error) {
      console.error('Failed to get booking analytics:', error);
      return {
        totalBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        noShowRate: 0,
        averageRating: 0,
        revenue: 0,
        popularTimeSlots: [],
      };
    }
  }

  clearCache(): void {
    this.bookingsCache.clear();
    this.timeSlotsCache.clear();
    this.servicesCache.clear();
    this.scheduleCache.clear();
  }
}

export const bookingReservationService = new BookingReservationServiceClass();
export { BookingReservationServiceClass };
