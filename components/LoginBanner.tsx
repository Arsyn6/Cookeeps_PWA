// components/LoginBanner.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { User } from "@supabase/supabase-js";

export default function LoginBanner() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Don't render anything if loading or user is already logged in
  if (loading || user) return null;

  return (
    <div className="w-full bg-white border border-brand-primary/10 rounded-2xl p-4 shadow-sm flex items-center justify-between">
      <span className="text-brand-primary font-medium text-sm">
        You're not Signed in, click here
      </span>
      <Link href="/Login">
        <Button className="bg-brand-primary hover:bg-brand-primary/90 text-brand-surface font-semibold rounded-xl text-xs px-4 py-2 cursor-pointer transition-all">
          Sign In
        </Button>
      </Link>
    </div>
  );
}