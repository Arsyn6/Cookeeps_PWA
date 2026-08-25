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

webPush.setVapidDetails('mailto:shaziarsyanawra06@gmail.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

Deno.serve(async (_req) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const now = new Date();

  // Fetch active subscriptions
  const { data: subscriptions } = await supabase.from('user_push_subscriptions').select('*');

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
      // Check if a notification was already sent for this order + lead time.
      // Uses a plain existence check (limit 1, inspect the array) rather than
      // .single(), which throws/errors on anything other than exactly one row.
      // That matters here: if a race between overlapping runs ever produced
      // two dedupe rows for the same (order_id, lead_time_hours), .single()
      // would error, `alreadySent` would resolve to null either way, and the
      // dedupe check would fail OPEN — silently re-sending duplicates forever.
      // (Pair this with a UNIQUE(order_id, lead_time_hours) constraint on
      // sent_order_notifications so that race can't happen in the first place.)
      const { data: alreadySentRows } = await supabase
        .from('sent_order_notifications')
        .select('id')
        .eq('order_id', order.id)
        .eq('lead_time_hours', leadTimeHours)
        .limit(1);

      if (alreadySentRows && alreadySentRows.length > 0) continue;

      // Format date for notification display
      const formattedDueDate = new Date(order.due_date).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
        //en-GB
      });

      // Include Customer Name and Due Date in notification message
      const payload = JSON.stringify({
        title: 'ORDER DEADLINE',
        body: `Order for ${order.customer_name} is due on ${formattedDueDate}!`,
        orderId: order.id,
      });

      try {
        // Short TTL: if the device is offline for a while, we don't want a
        // deadline reminder to sit queued and arrive hours/days late once it
        // reconnects. 3600s = 1 hour is more useful than the push service's
        // default (often ~4 weeks).
        await webPush.sendNotification(sub.subscription, payload, { TTL: 3600 });

        // Record sent log. onConflict + ignoreDuplicates makes this a no-op
        // instead of an error if another concurrent run already inserted the
        // same (order_id, lead_time_hours) row — requires the unique
        // constraint mentioned above.
        
        await supabase
          .from('sent_order_notifications')
          .upsert(
            { order_id: order.id, lead_time_hours: leadTimeHours },
            { onConflict: 'endpoint, lead_time_hours', ignoreDuplicates: true }
       );
       
      } catch (err) {
        console.error('Push dispatch failed for sub:', sub.id, err);

        // 404/410 means the subscription is permanently dead (browser revoked
        // it, user uninstalled, etc.) — every future run will keep retrying
        // and failing on it forever unless it's removed here.
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('user_push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
    status: 200,
  });
});