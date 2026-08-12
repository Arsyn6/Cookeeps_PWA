// hooks/useNotificationDeepLink.ts
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useOrderStore } from '@/store/useOrderStore';

export function useNotificationDeepLink() {
  const searchParams = useSearchParams();
  const { orders, openEditModal } = useOrderStore();

  useEffect(() => {
    const targetOrderId = searchParams.get('orderId');
    if (targetOrderId && orders.length > 0) {
      const matchedOrder = orders.find((o) => o.id === targetOrderId);
      if (matchedOrder) {
        openEditModal(matchedOrder);
      }
    }
  }, [searchParams, orders, openEditModal]);
}