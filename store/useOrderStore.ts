// store/useOrderStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { createClient } from '@/utils/supabase/client';
import { User } from '@supabase/supabase-js';
import { toast } from 'sonner';


export interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  payment_status: 'Paid' | 'Unpaid';
  order_status: 'In Progress' | 'Ready' | 'Done' | 'Canceled';
  due_date: string | null;
  extra_notes?: string | null;
  total_price?: number;
  completed_at?: string | null;
  items: OrderItem[];
}

export interface OrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price_at_sale: number;
  name: string; 
}

export interface ProductData {
  id: string;
  name: string;
  description: string | null;
  tag: "cookies" | "cake" | "none";
  price: number;
  currentStock: number;
  lowStockThreshold: number;
  imageUrl: string | null;
}

export interface OrderItemInput {
  product_id: string;
  quantity: number;
  price_at_sale: number;
}

// --- UTILITY DATA PAYLOADS ---
// Automatically derives fields from OrderItem, removing IDs handled at assignment time
export type OrderItemPayload = Omit<OrderItem, 'id'> & { id?: string };

export type CreateOrderInput = Omit<
  Order,
  'id' | 'order_status' | 'payment_status' | 'items' | 'completed_at'
> & {
  items: OrderItemPayload[];
};

export type UpdateOrderFieldsPayload = {
  customer_name: string;
  customer_phone: string;
  extra_notes: string | null;
  due_date: string | null;
  total_price?: number;
  items?: OrderItemPayload[];
};

type PendingAction =
  | { type: 'create'; order: Order; items: OrderItem[] }
  | { type: 'updateStatus'; orderId: string; status: Order['order_status'] }
  | { type: 'updatePayment'; orderId: string; status: Order['payment_status'] }
  | { type: 'updateFields'; orderId: string; data: UpdateOrderFieldsPayload };
  

interface OrderStore {
  orders: Order[];
  offlineQueue: PendingAction[];
  isLoading: boolean;

  user: User | null;
  setUser: (user: User | null) => void;
  isAdmin: boolean;

  isEditModalOpen: boolean;
  editingOrder: Order | null;
  openEditModal: (order: Order) => void;
  closeEditModal: () => void;

  updateOrderStatus: (orderId: string, status: Order['order_status']) => Promise<void>;
  updateOrderFields: (id: string, updatedData: UpdateOrderFieldsPayload) => Promise<void>;
  updatePaymentStatus: (orderId: string, status: Order['payment_status']) => Promise<void>;

  fetchOrders: () => Promise<void>;
  createOrder: (data: CreateOrderInput) => Promise<string>;
  syncOfflineData: () => Promise<void>;

  products: ProductData[];
  isLoadingProducts: boolean;

  fetchProducts: () => Promise<void>;
  updateStockLevel: (productId: string, newStock: number, reason?: string) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  getQuickStats: () => { totalStock: number; lowStockItemsCount: number; outOfStockCount: number };
}

// IndexedDB storage adapter for Zustand persist middleware

const indexedDBStorage: StateStorage = {
  getItem: async (name) => (await idbGet(name)) ?? null,
  setItem: async (name, value) => idbSet(name, value),
  removeItem: async (name) => idbDel(name),
};

// Store
export const useOrderStore = create<OrderStore>()(
  persist(
    (set, get) => ({
      orders: [],
      offlineQueue: [],
      isLoading: false,

      user: null,
      isAdmin: false,
      setUser: (user) => set({ user, isAdmin: !!user }),

      isEditModalOpen: false,
      editingOrder: null,
      openEditModal: (order) => set({ isEditModalOpen: true, editingOrder: order }),
      closeEditModal: () => set({ isEditModalOpen: false, editingOrder: null }),

      products: [],
      isLoadingProducts: false,

      // 1. FETCH & REFRESH ORDERS
      fetchOrders: async () => {
        set({ isLoading: true });
        const supabase = createClient();

        if (navigator.onLine) {
          const { data, error } = await supabase
            .from('orders')
            .select('*, items:order_items(*, product:products(name))')
            .order('due_date', { ascending: true });

            if (!error && data) {
            // Flatten the relational product name right here
            const formattedOrders: Order[] = data.map((order: any) => ({
              ...order,
              items: (order.items || []).map((item: any) => ({
                id: item.id,
                order_id: item.order_id,
                product_id: item.product_id,
                quantity: item.quantity,
                price_at_sale: item.price_at_sale,
                name: item.product?.name || "Loading Product", // 👈 Pull nested name to the top level
              })),
            }));

            set({ orders: formattedOrders, isLoading: false });
            return;
          } else if (error) {
          console.error("Supabase fetch failed:", error.message);
          }
        } else {
          console.log("App is offline. Preserving local cache state.");
        }

        set({ isLoading: false });
      },

      // 2. CREATE ORDER WITH DYNAMIC DEADLINE STOCK RE-ALLOCATION
      createOrder: async (data) => {
        set({ isLoading: true });

       // Generate absolute, secure client UUIDs and unified creation time
        const newOrderId = crypto.randomUUID();

        const orderPayload: Order = {
          id: newOrderId,
          customer_name: data.customer_name,
          customer_phone: data.customer_phone,
          payment_status: 'Unpaid',
          order_status: 'In Progress',
          due_date: data.due_date,
          extra_notes: data.extra_notes,
          total_price: data.total_price,
          completed_at: null,
          items: [], 
        };

        const itemsPayload = data.items.map((item) => ({
          id: crypto.randomUUID(),
          order_id: newOrderId, // Permanently bound here on the client device
          product_id: item.product_id,
          name: item.name,
          quantity: item.quantity,
          price_at_sale: item.price_at_sale,
        }));

        const optimisticOrder: Order = {
          ...orderPayload,
          items: itemsPayload,
        };

        // Snapshot local state to safely handle potential rollbacks
        const previousOrders = get().orders;

        // Render immediately to the user interface
        set((state) => ({ orders: [optimisticOrder, ...state.orders] }));

        if (!navigator.onLine) {
          set((state) => ({
            offlineQueue: [
              ...state.offlineQueue,
              { type: 'create', order: orderPayload, items: itemsPayload },
            ],
          isLoading: false,
          }));
          return newOrderId; // Returns the permanent ID straight away for offline routing
        }

        try {
          const supabase = createClient();
          const { items, ...dbPayload } = optimisticOrder;

          // Push the base record using our existing permanent client UUID
          const { error: orderErr } = await supabase
            .from('orders')
            .insert([dbPayload]);

          if (orderErr) throw orderErr;

          // Strip 'name' out so Supabase doesn't reject the payload
          const dbItemsPayload = itemsPayload.map(({ name, ...dbItem }) => dbItem);

          // Batch insert the linked items array using the clean database payload
          const { error: itemsErr } = await supabase
            .from('order_items')
            .insert(dbItemsPayload); 

          if (itemsErr) {
            // Clean up orphaned parent record if child records fail
            await supabase.from('orders').delete().eq('id', newOrderId)
            throw itemsErr;
          }

          // Trigger Atomic Stock Re-allocation Interceptor
          const { error: rpcErr } = await supabase.rpc('handle_deadline_stock_reallocation', {
            p_order_id: newOrderId,
          });
          if (rpcErr) throw rpcErr;

          // Parallel execution optimizes performance over cellular links (fetch 1x overlap latency)
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);
          return newOrderId;

        } catch (err: any) {
          console.error('🚨 Online database write failed:', {
            message: err?.message,
            code: err?.code,
            rawError: err
          });
          set({ orders: previousOrders });
          throw err;
        } finally {
          set({ isLoading: false });
        }
      },

      updateOrderStatus: async (orderId, status) => {
        set({ isLoading: true });
        const completedAtTimestamp = status === 'Done' ? new Date().toISOString() : null;
        // Capture snapshots for an exact state rollback if things fail
        const previousOrders = get().orders;
        const previousProducts = get().products;
        const isCanceling = status === 'Canceled';

        // Optimistic update applies immediately regardless of connectivity.
        set((state) => {
          let updatedProducts = [...state.products];
            // If the order has items in our local state, add them back to the stock
            if (isCanceling) {
              // Find the specific order being canceled
            const orderToCancel = state.orders.find((o) => o.id === orderId);
            if (orderToCancel?.items) {
              updatedProducts = state.products.map((product) => {
                const matchedItem = orderToCancel.items.find((item) => item.product_id === product.id);
                return matchedItem 
                  ? { ...product, currentStock: (product.currentStock ?? 0) + matchedItem.quantity }
                  : product;
              });
            }
          }
          return {
            orders: state.orders.map((order) =>
              order.id === orderId ? { ...order, order_status: status, completed_at: completedAtTimestamp } : order
            ),
            products: updatedProducts
          };
        });

        // Offline queue backup
        if (!navigator.onLine) {
          set((state) => ({
            offlineQueue: [...state.offlineQueue, { type: 'updateStatus', orderId, status }],
            isLoading: false,
          }));
          return;
        }

        const supabase = createClient();
        try {
          const { error: statusErr } = await supabase
            .from('orders')
            .update({ order_status: status, completed_at: completedAtTimestamp })
            .eq('id', orderId);

          if (statusErr) throw statusErr;

        } catch (err: any) {
          console.error('🚨 Failed to update status:', {
            message: err?.message || 'Unknown error',
            code: err?.code,
            rawError: err
          });

          // Safe rollback to historical state snapshot if network drops mid-execution
          set({ 
            orders: previousOrders,
            products: previousProducts 
          });

          // Re-sync with actual database state if a failure occurs
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);
        } finally {
          set({ isLoading: false });
        }
      },

      updatePaymentStatus: async (orderId, status) => {
        set({ isLoading: true });
        const previousOrders = get().orders;

        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === orderId ? { ...order, payment_status: status } : order
          ),
        }));

        if (!navigator.onLine) {
          set((state) => ({
            offlineQueue: [...state.offlineQueue, { type: 'updatePayment', orderId, status }],
            isLoading: false,
          }));
          return;
        }

        const supabase = createClient();
        try {
          const { error } = await supabase
            .from('orders')
            .update({ payment_status: status })
            .eq('id', orderId);

         if (error) throw error;
        } catch (err: any) {
          console.error('Failed to update payment status details:', { message: err?.message, code: err?.code });
          set({ orders: previousOrders });
        } finally {
          set({ isLoading: false });
        }
      },

      // update order fields & synchronize stock
      updateOrderFields: async (id: string, updatedData: UpdateOrderFieldsPayload) => {
        set({ isLoading: true });
        const previousOrders = get().orders;
        const previousProducts = get().products;

        // Process items FIRST so the exact same IDs and names are used everywhere
        const updatedItems = updatedData.items
          ? updatedData.items.map((i) => ({
              id: i.id || crypto.randomUUID(), // Preserves existing ID, generates new one ONLY for brand new items
              order_id: id,
              product_id: i.product_id,
              name: i.name, // Retain name so the OrderCard doesn't go blank in the UI
              quantity: Number(i.quantity),
              price_at_sale: Number(i.price_at_sale),
            }))
          : null;

        // Optimistically update local store state
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id
              ? {
                  ...order,
                  customer_name: updatedData.customer_name,
                  customer_phone: updatedData.customer_phone,
                  extra_notes: updatedData.extra_notes,
                  due_date: updatedData.due_date,
                  total_price: updatedData.total_price ?? order.total_price,
                  items: updatedItems ?? order.items, // Uses unified items array
                }
              : order
          ),
        }));

        // Handle offline mode
        if (!navigator.onLine) {
          set((state) => ({
            offlineQueue: [
              ...state.offlineQueue, 
              { 
                type: 'updateFields', 
                orderId: id, 
                data: { 
                  ...updatedData, 
                  // Safe conditional spread: If updatedItems exists, overwrite items. 
                  // If it is null, append nothing at all, keeping TypeScript happy.
                  ...(updatedItems ? { items: updatedItems } : {}),
              },
            },
          ],
            isLoading: false,
          }));
          return;
        }

        // Online supabase sync
        const supabase = createClient();
        try {
          const { error: orderError } = await supabase
            .from('orders')
            .update({
              customer_name: updatedData.customer_name,
              customer_phone: updatedData.customer_phone,
              extra_notes: updatedData.extra_notes,
              due_date: updatedData.due_date,
              total_price: updatedData.total_price
            })
            .eq('id', id);

          if (orderError) throw orderError;

          // If items changed, execute the drop-and-replace batch rewrite, RPC stock sync
          if (updatedItems) {
            // Strip out local 'id', 'name', and 'order_id' so RPC receives pure payload
            const dbItemsPayload = updatedItems.map((item) => ({
              product_id: item.product_id,
              quantity: item.quantity,
              price_at_sale: item.price_at_sale,
            }));

            const { error: syncErr } = await supabase.rpc('sync_order_items_and_stock', {
              p_order_id: id,
              p_new_items: dbItemsPayload,
            });

            if (syncErr) throw syncErr;
          }

          // Re-fetch both orders & products to sync real server IDs and stock levels
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);

        } catch (error: any) {
          console.error('🚨 Failed to update order:', error?.message || error);
          
          // Rollback to previous state on failure
          set({
            orders: previousOrders,
            products: previousProducts,
          });

          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // 3. BACKGROUND SYNC FLUSH LOOP
      syncOfflineData: async () => {
        if (!navigator.onLine) return;

        const { offlineQueue } = get();
        if (offlineQueue.length === 0) return;

        const supabase = createClient();
        console.log(`Connection restored. Syncing ${offlineQueue.length} pending transactions...`);

        for (const action of offlineQueue) {
          try {
            switch (action.type) {
              case 'create': {
                const { items, ...dbSyncPayload } = action.order;
                const { error: orderErr } = await supabase
                  .from('orders')
                  .insert([dbSyncPayload]);

                if (orderErr) throw orderErr;

                // Strip frontend-only 'name' property during batch sync!
                const dbItemsPayload = action.items.map(({ name, ...dbItem }) => dbItem);
                const { error: itemsErr } = await supabase
                  .from('order_items')
                  .insert(dbItemsPayload);

                if (itemsErr) throw itemsErr;

                // Fire stock allocations directly using the shared stable client-side UUID
                await supabase.rpc('handle_deadline_stock_reallocation', { p_order_id: action.order.id });
                break;
              }
              case 'updateStatus': {
                const completedAtTimestamp = action.status === 'Done' ? new Date().toISOString() : null;
                const { error } = await supabase
                  .from('orders')
                  .update({ order_status: action.status, completed_at: completedAtTimestamp })
                  .eq('id', action.orderId);
                if (error) throw error;
                break;
              }
              case 'updatePayment': {
                const { error } = await supabase
                  .from('orders')
                  .update({ payment_status: action.status })
                  .eq('id', action.orderId);
                if (error) throw error;
                break;
              }
              case 'updateFields': {
                const { error } = await supabase
                  .from('orders')
                  .update({
                    customer_name: action.data.customer_name,
                    customer_phone: action.data.customer_phone,
                    extra_notes: action.data.extra_notes,
                    due_date: action.data.due_date,
                    total_price: action.data.total_price,
                  })
                  .eq('id', action.orderId);
                if (error) throw error;

            // Synchronize updated order items offline
                if (action.data.items) {
                  const dbItemsPayload = action.data.items.map(({ name, ...dbItem }: any) => dbItem);
                  const { error: syncErr } = await supabase.rpc('sync_order_items_and_stock', {
                    p_order_id: action.orderId,
                    p_new_items: dbItemsPayload
                  });
                  if (syncErr) throw syncErr;
                }
                break;
              }
            }

            // Evict safely from queue on processed success
            set((state) => ({ offlineQueue: state.offlineQueue.filter((a) => a !== action) }));
          } catch (singleActionError) {
            console.error('🚨 Queue step execution failed, retention scheduled for next retry:', singleActionError);
          }
        }

        await Promise.all([get().fetchOrders(), get().fetchProducts()]);
      },

      // 4. PRODUCT & INVENTORY ACTIONS
      fetchProducts: async () => {
        set({ isLoadingProducts: true });

        if (!navigator.onLine) {
          console.log("App is offline. Preserving locally cached product list.");
          set({ isLoadingProducts: false });
          return;
        }

        const supabase = createClient();
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .order("name", { ascending: true });

        if (!error && data) {
          const mappedProducts: ProductData[] = data.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: p.price,
            currentStock: p.stock,
            lowStockThreshold: p.low_stock_threshold,
            tag: p.tag as "cookies" | "cake" | "none",
            imageUrl: p.image_url,
          }));
          set({ products: mappedProducts, isLoadingProducts: false });
        } else {
          if (error) console.error("Error fetching items:", error.message);
          set({ isLoadingProducts: false });
        }
      },

      updateStockLevel: async (productId, newStock, reason = "Manual Adjustment") => {
        const updatedStock = Math.max(0, newStock);
        const previousProducts = get().products;

        const productToUpdate = previousProducts.find((p) => p.id === productId);
        if (!productToUpdate) return;

        const oldStock = productToUpdate.currentStock;
        const changeAmount = updatedStock - oldStock;

        if (changeAmount === 0) return;

        set({
          products: previousProducts.map((p) =>
            p.id === productId ? { ...p, currentStock: updatedStock } : p
          ),
        });

        try {
          const supabase = createClient();

          const { error: productError } = await supabase
            .from("products")
            .update({ stock: updatedStock })
            .eq('id', productId);

          if (productError) throw productError;

          const { error: logError } = await supabase
            .from("stock_logs")
            .insert([
              {
                product_id: productId,
                old_stock: oldStock,
                new_stock: updatedStock,
                change_amount: changeAmount,
                reason: reason
              }
            ]);

          if (logError) {
            console.warn("Stock updated, but failed to log history:", logError.message);
          }

        } catch (error) {
          console.error("Database counter write failed:", error);
          set({ products: previousProducts });
        }
      },

      // Delete product action
      deleteProduct: async (id: string) => {
      const previousProducts = get().products;
      const deletedProduct = previousProducts.find((p) => p.id === id);

      // Remove from UI immediately optimistic update
      set((state) => ({
        products: state.products.filter((product) => product.id !== id),
      }));

      try {
        const supabase = createClient();
        const { error: delError } = await supabase
          .from("products")
          .delete()
          .eq("id", id);

        if (delError) throw delError;

        toast.success(`Removed ${deletedProduct?.name || "product"}`);
      } catch (err: any) {
        // Roll back state if Supabase fails
        set({ products: previousProducts });
        console.error(`Failed to delete product ${id}:`, err.message);
        toast.error(`Failed to delete product: ${err.message}`);
      }
    },

      getQuickStats: () => {
        const products = get().products;
        let totalStock = 0;
        let lowStockItemsCount = 0;
        let outOfStockCount = 0;

        products.forEach((p) => {
          totalStock += p.currentStock;
          if (p.currentStock === 0) {
            outOfStockCount++;
          } else if (p.currentStock <= p.lowStockThreshold) {
            lowStockItemsCount++;
          }
        });

        return { totalStock, lowStockItemsCount, outOfStockCount };
      },
    }),
    {
      name: 'cookeeps-bakery-pwa-storage',
      storage: createJSONStorage(() => indexedDBStorage),
      partialize: (state) => ({
        orders: state.orders,
        offlineQueue: state.offlineQueue,
        products: state.products,
      }),
    }
  )
);
