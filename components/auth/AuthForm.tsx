'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, KeyRound } from 'lucide-react';
import { toast } from 'sonner';

const supabase = createClient();

export default function AuthForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast.error('Sign-in failed', { description: error.message });
      } else {
        toast.success('Welcome back!');
        router.push('/');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md bg-brand-surface border-brand-primary/10 shadow-2xl rounded-2xl">
      <CardHeader className="space-y-1.5 text-center pb-4">
        <div className="w-12 h-12 bg-brand-neutral/10 rounded-2xl flex items-center justify-center mx-auto mb-2 border border-brand-neutral/20">
          <KeyRound className="w-6 h-6 text-brand-neutral" />
        </div>
        <CardTitle className="text-2xl font-bold text-brand-primary">Admin Sign In</CardTitle>
        <CardDescription className="text-brand-primary/70 text-sm">
          Access order tracking and inventory management
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSignIn} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-medium text-brand-primary">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="admin@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="rounded-xl border-brand-primary/20 bg-brand-bg/50 focus:border-brand-neutral"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-medium text-brand-primary">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="rounded-xl border-brand-primary/20 bg-brand-bg/50 focus:border-brand-neutral"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-brand-primary hover:bg-brand-primary/90 text-brand-surface rounded-xl font-semibold cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Sign In
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}