// components/NavbarNotification.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { BellRing, BellOff, X, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeUserToPush, unsubscribeUserFromPush } from '@/utils/pushNotifications';
import { createClient } from '@/utils/supabase/client';

const LEAD_TIME_OPTIONS = [
  { label: '3 Hours before', value: 3 },
  { label: '24 Hours (1 Day) before', value: 24 },
  { label: '48 Hours (2 Days) before', value: 48 },
  { label: '72 Hours (3 Days) before', value: 72 },
];

export default function NavbarNotification() {
  const [isOpen, setIsOpen] = useState(false);
  const [leadTime, setLeadTime] = useState<number>(24);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadPreference() {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) return;

      // Notification.permission === 'granted' only means the browser *would*
      // allow a subscription — it doesn't mean one actually exists. A prior
      // subscribe() attempt could have failed after permission was granted,
      // or the subscription could have been silently dropped by the browser.
      // Check for a real, currently-active PushSubscription instead.
      let activeSubscription: PushSubscription | null = null;
      if (Notification.permission === 'granted') {
        try {
          const registration = await navigator.serviceWorker.ready;
          activeSubscription = await registration.pushManager.getSubscription();
        } catch {
          activeSubscription = null;
        }
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        // A user can now have one row per device. Look up THIS device's own
        // row by endpoint active subscription; otherwise fall
        // back to the most recently updated row just to show a sensible
        // default lead time. Either way, .maybeSingle() can no longer see
        // more than one row, since we're always filtering to at most one.
        const query = activeSubscription
          ? supabase
              .from('user_push_subscriptions')
              .select('lead_time_hours')
              .eq('user_id', user.id)
              .eq('endpoint', activeSubscription.endpoint)
              .maybeSingle()
          : supabase
              .from('user_push_subscriptions')
              .select('lead_time_hours')
              .eq('user_id', user.id)
              .order('updated_at', { ascending: false })
              .limit(1)
              .maybeSingle();

        const { data } = await query;

        if (data) {
          setLeadTime(data.lead_time_hours);
          setIsEnabled(!!activeSubscription);
        }
      }
    }
    loadPreference();
  }, []);

  const handleSelectOption = async (selectedTime: number) => {
    if (!('Notification' in window)) {
      toast.error('Not Supported', {
        description: 'Push notifications are not supported by your browser.',
      });
      return;
    }

    // If clicking the currently active option, unsubscribe/turn off
    if (isEnabled && leadTime === selectedTime) {
      setIsSaving(true);
      try {
        const success = await unsubscribeUserFromPush();
        setIsEnabled(!success ? isEnabled : false);
        if (success) {
          toast.info('Notifications Disabled');
        } else {
          toast.error('Failed to disable notifications.');
        }
      } catch (err) {
        console.error('Failed to disable notifications:', err);
        toast.error('Failed to disable notifications.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    setLeadTime(selectedTime);
    setIsSaving(true);

    try {
      // If previously blocked by user, direct to browser settings
      // (Browsers automatically prevent website re-prompting once explicitly blocked)
      if (Notification.permission === 'denied') {
        toast.error('Notifications Blocked', {
          description: 'Please unblock notifications in your browser address bar settings to enable alerts.',
        });
        setIsEnabled(false);
        return;
      }

      // Prompt native browser permission dialog if not granted yet
      const permission = await Notification.requestPermission();

      if (permission === 'granted') {
        const success = await subscribeUserToPush(selectedTime);
        if (success) {
          setIsEnabled(true);
          toast.success('Notifications Enabled', {
            description: `You will be notified ${LEAD_TIME_OPTIONS.find((o) => o.value === selectedTime)?.label.toLowerCase()}.`,
          });
        } else {
          setIsEnabled(false);
        }
      } else {
        setIsEnabled(false);
        toast.warning('Permission Required', {
          description: 'Notification access was not granted.',
        });
      }
    } catch (err) {
      console.error('Failed to update notification settings:', err);
      setIsEnabled(false);
      toast.error('Error', {
        description: 'An error occurred while setting up notifications.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Navbar Bell Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="relative p-2 rounded-xl text-nav-link hover:bg-white/10 transition-colors cursor-pointer"
        aria-label="Notification Settings"
      >
        {isEnabled ? (
          <BellRing className="w-5 h-5 text-brand-surface" />
        ) : (
          <BellOff className="w-5 h-5 text-nav-link/70 hover:text-nav-link" />
        )}
        {isEnabled && (
          <span className="absolute top-2 right-2 w-2 h-2 bg-brand-action rounded-full ring-2 ring-brand-primary" />
        )}
      </button>

      {/* Preferences Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="bg-brand-surface rounded-2xl p-6 max-w-md w-full shadow-2xl border border-brand-primary/10 text-brand-primary">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-brand-primary/10">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-brand-neutral" />
                <h3 className="font-bold text-lg text-brand-primary">Deadline Reminders</h3>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-brand-primary/50 hover:bg-brand-bg hover:text-brand-primary transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-brand-primary/80 my-4 leading-relaxed font-sans">
              Select how far in advance you want to be notified when an order deadline is approaching.
            </p>

            {/* Notification Lead-Time Options */}
            <div className="space-y-2.5">
              {LEAD_TIME_OPTIONS.map((option) => {
                const isSelected = leadTime === option.value && isEnabled;
                return (
                  <button
                    key={option.value}
                    disabled={isSaving}
                    onClick={() => handleSelectOption(option.value)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl text-sm font-medium border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-brand-neutral bg-brand-neutral/10 text-brand-primary font-bold shadow-xs'
                        : 'border-brand-primary/15 hover:bg-brand-bg hover:border-brand-neutral/40 text-brand-primary/80'
                    }`}
                  >
                    <span>{option.label}</span>

                    {/* Right-side Checkmark / Spinner */}
                    {isSelected &&
                      (isSaving ? (
                        <Loader2 className="w-4 h-4 text-brand-neutral animate-spin" />
                      ) : (
                        <Check className="w-5 h-5 text-brand-neutral stroke-[2.5]" />
                      ))}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}