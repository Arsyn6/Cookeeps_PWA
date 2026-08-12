"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client"; // Adjust path to your Supabase client
import { useOrderStore } from "@/store/useOrderStore"; // Adjust path to your Zustand store

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  // Local state to block rendering until Supabase responds
  const supabase = createClient();
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const setUser = useOrderStore((state) => state.setUser);

  useEffect(() => {
    // Fetch the session immediately on mount
    const checkInitialSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        
        // Push the user (or null) to your Zustand store
        setUser(session?.user ?? null);
      } catch (error) {
        console.error('Error fetching session:', error);
        setUser(null);
      } finally {
        // Once the check is complete, drop the loading screen
        setIsAuthLoading(false);
      }
    };

    checkInitialSession();

    // Set up a listener for future login/logout events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    // Cleanup the listener when the provider unmounts
    return () => {
      subscription.unsubscribe();
    };
  }, [setUser]);

  // loading
  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-gray-50">
        {/* Spinner */}
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-brand-primary border-t-transparent"></div>
      </div>
    );
  }

  return <>{children}</>;
}