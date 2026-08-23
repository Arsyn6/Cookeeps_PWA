// utils/pushNotifications.ts
import { createClient } from '@/utils/supabase/client';
import { toast } from 'sonner';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeUserToPush(leadTimeHours: number): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    toast.error('Push notifications are not supported on this browser.');
    return false;
  }

  if (!VAPID_PUBLIC_KEY) {
    console.error('NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set.');
    toast.error('Push notifications are misconfigured.');
    return false;
  }

  // Request permission
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    toast.warning('Notification permission was denied.');
    return false;
  }

  const registration = await navigator.serviceWorker.ready;

  let subscription: PushSubscription | null = null;
  try {
    subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }
  } catch (err) {
    console.error('Failed to create push subscription:', err);
    toast.error('Could not set up push notifications on this device.');
    return false;
  }

  // Save push subscription and chosen lead-time preference to Supabase
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { error } = await supabase
    .from('user_push_subscriptions')
    .upsert(
      {
        user_id: user.id,
        endpoint: subscription.endpoint,
        subscription: subscription.toJSON(),
        lead_time_hours: leadTimeHours,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );

  if (error) {
    console.error('Error saving subscription:', error);
    return false;
  }

  return true;
}

// Fully tears down a push subscription: unregisters it from the browser's
// PushManager (not just the DB row). Skipping this leaves an active
// PushSubscription on the device with no server-side record — the browser
// still thinks it's subscribed, and re-enabling later can create a mismatch
// between what's registered locally and what's saved to Supabase.
export async function unsubscribeUserFromPush(): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let endpoint: string | null = null;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        endpoint = subscription.endpoint;
        await subscription.unsubscribe();
      }
    }
  } catch (err) {
    console.error('Failed to unsubscribe from PushManager:', err);
    // Continue on to remove the DB row regardless — an orphaned server-side
    // row is worse than an orphaned browser subscription (it keeps getting
    // pushed to and failing silently on the edge function side).
  }

  if (user && endpoint) {
    const { error } = await supabase
      .from('user_push_subscriptions')
      .delete()
      .eq('user_id', user.id)
      .eq('endpoint', endpoint);
    if (error) {
      console.error('Failed to delete subscription row:', error);
      return false;
    }
  }
 
  return true;
}