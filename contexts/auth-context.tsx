import { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';

type Profile = Database['public']['Tables']['profiles']['Row'];

type AuthContextType = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string, phone: string, role: 'customer' | 'business_owner') => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  enterDemoMode: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  // Failsafe: Force loading to complete after 3 seconds
  useEffect(() => {
    const failsafeTimer = setTimeout(() => {
      if (loading) {
        console.warn('⏱️ Auth loading timeout - forcing completion');
        setLoading(false);
      }
    }, 3000);

    return () => clearTimeout(failsafeTimer);
  }, [loading]);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching profile:', error);
      return null;
    }

    return data;
  };

  const refreshProfile = async () => {
    if (user) {
      const profileData = await fetchProfile(user.id);
      setProfile(profileData);
    }
  };

  useEffect(() => {
    // If in demo mode, don't let Supabase auth changes overwrite our fake state
    if (isDemo) {
      console.log('🛡️ Auth effect skipped (Demo Mode active)');
      return;
    }

    let isMounted = true;

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted || isDemo) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        fetchProfile(session.user.id).then(p => {
          if (isMounted && !isDemo) setProfile(p);
        });
      }

      setLoading(false);
    }).catch((error) => {
      console.error('Error getting session:', error);
      if (isMounted) setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!isMounted || isDemo) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          const profileData = await fetchProfile(session.user.id);
          if (isMounted && !isDemo) setProfile(profileData);
        } else {
          setProfile(null);
        }

        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [isDemo]);


  const signIn = async (email: string, password: string) => {
    setIsDemo(false);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    phone: string,
    role: 'customer' | 'business_owner'
  ) => {
    setIsDemo(false);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone: phone,
          role: role,
        },
      },
    });

    if (error) throw error;

    // Check if email confirmation is required
    if (data?.user && !data.session) {
      // Create profile manually if it wasn't triggered (though trigger should handle it)
      // But if the user is not confirmed, the trigger might fail if it relies on public user existence? 
      // Actually triggers on auth.users Run regardless of confirmation usually.

      Alert.alert(
        'Verify your email',
        'Please check your email to confirm your account before signing in. check spam folder as well.'
      );
      return;
    }

    // Profile will be created automatically by database trigger
    console.log('✅ User signed up successfully:', data.user?.email);
  };

  const signOut = async () => {
    if (isDemo) {
      setIsDemo(false);
      setSession(null);
      setUser(null);
      setProfile(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (isDemo) {
      setProfile(prev => prev ? ({ ...prev, ...updates } as Profile) : null);
      return;
    }

    if (!user) throw new Error('No user logged in');

    // @ts-ignore
    const { error } = await supabase
      .from('profiles')
      // @ts-ignore
      .update(updates)
      .eq('id', user.id);

    if (error) throw error;

    await refreshProfile();
  };

  const enterDemoMode = () => {
    setIsDemo(true);
    setLoading(false); // Force loading to stop

    // Create fake user/profile
    const demoUser: User = {
      id: 'demo-user-id',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: new Date().toISOString()
    } as User;

    const demoProfile: any = {
      id: 'demo-user-id',
      full_name: 'Demo Guest',
      email: 'demo@guest.com',
      role: 'customer',
      phone: '0000000000',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      user_type: 'customer'
    };

    setUser(demoUser);
    setProfile(demoProfile);
    console.log('🚀 Entered Demo Mode');
  };


  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isDemo,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updateProfile,
        refreshProfile,
        enterDemoMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
