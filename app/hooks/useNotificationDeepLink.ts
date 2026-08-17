// hooks/useNotificationDeepLink.ts
import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useOrderStore } from '@/store/useOrderStore';

export function useNotificationDeepLink() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { orders, openEditModal } = useOrderStore();

  // Without this, the effect re-fires on every `orders` reference change
  // (any background fetch/poll) as long as ?orderId stays in the URL — which
  // silently reopens the modal even after the user has closed it. Track which
  // orderId we've already handled so it only opens once per deep link.
  const handledOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    const targetOrderId = searchParams.get('orderId');
    if (!targetOrderId || targetOrderId === handledOrderIdRef.current) return;
    if (orders.length === 0) return;

    const matchedOrder = orders.find((o) => o.id === targetOrderId);
    if (matchedOrder) {
      handledOrderIdRef.current = targetOrderId;
      openEditModal(matchedOrder);

      // Clear the param so a later navigation/back button, or another
      // background orders refresh, doesn't re-trigger this deep link.
      const params = new URLSearchParams(searchParams.toString());
      params.delete('orderId');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    }
  }, [searchParams, orders, openEditModal, router, pathname]);
}