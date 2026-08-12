// utils/supabase/functions/send-deadline-notifications/index.ts
declare global {
  const Deno: {
    env: {
      get(key: string): string | undefined;
    };
    serve(handler: (req: Request) => Promise<Response> | Response): void;
  };
}

export {};

// @ts-ignore - The runtime environment resolves npm: specifiers.
import { createClient } from 'npm:@supabase/supabase-js@2';
// @ts-ignore - The runtime environment resolves npm: specifiers.
import webPush from 'npm:web-push@3.6.3';

const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

webPush.setVapidDetails(
  'mailto:shaziarsyanawra06@gmail.com',
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

Deno.serve(async (_req) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const now = new Date();

  // Fetch active subscriptions
  const { data: subscriptions } = await supabase
    .from('user_push_subscriptions')
    .select('*');

  if (!subscriptions || subscriptions.length === 0) {
    return new Response(JSON.stringify({ message: 'No subscriptions found.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  }

  for (const sub of subscriptions) {
    const leadTimeHours = sub.lead_time_hours;
    const targetThreshold = new Date(now.getTime() + leadTimeHours * 60 * 60 * 1000);

    // Query active orders approaching the exact target deadline
    const { data: upcomingOrders } = await supabase
      .from('orders')
      .select('id, customer_name, due_date, order_status')
      .neq('order_status', 'Done')
      .neq('order_status', 'Canceled')
      .lte('due_date', targetThreshold.toISOString())
      .gte('due_date', now.toISOString());

    if (!upcomingOrders) continue;

    for (const order of upcomingOrders) {
      // Check if notification was already sent for this lead time
      const { data: alreadySent } = await supabase
        .from('sent_order_notifications')
        .select('id')
        .eq('order_id', order.id)
        .eq('lead_time_hours', leadTimeHours)
        .single();

      if (alreadySent) continue;

      // Format date for notification display
      const formattedDueDate = new Date(order.due_date).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      // Include Customer Name and Due Date in notification message
      const payload = JSON.stringify({
        title: '⏰ Order Deadline',
        body: `Order for ${order.customer_name} is due on ${formattedDueDate}!`,
        orderId: order.id,
      });

      try {
        await webPush.sendNotification(sub.subscription, payload);

        // Record sent log
        await supabase.from('sent_order_notifications').insert({
          order_id: order.id,
          lead_time_hours: leadTimeHours,
        });
      } catch (err) {
        console.error('Push dispatch failed for sub:', sub.id, err);
      }
    }
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
    status: 200,
  });
});