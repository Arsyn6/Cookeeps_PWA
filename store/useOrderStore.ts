// store/useOrderStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { createClient } from '@/utils/supabase/client';
import type { User } from '@supabase/supabase-js';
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
  order_id?: string; // present when hydrated from / destined for the DB, absent on brand-new client items
  product_id: string;
  quantity: number;
  price_at_sale: number;
  name: string;
}

export interface ProductData {
  id: string;
  name: string;
  description: string | null;
  tag: 'cookies' | 'cake' | 'none';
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

// A relative stock adjustment (negative to deduct, positive to restore). Sent to the
// DB as a delta via RPC rather than an absolute value, so two concurrent writers
// (e.g. two devices completing different orders at once) can't clobber each other.
export interface StockChange {
  productId: string;
  delta: number;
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
  order_status?: Order['order_status'];
  items?: OrderItemPayload[];
};

type PendingAction =
  | { type: 'create'; order: Order; items: OrderItem[] }
  | {
      type: 'updateStatus';
      orderId: string;
      status: Order['order_status'];
      completedAt: string | null;
      stockChanges: StockChange[];
    }
  | { type: 'updatePayment'; orderId: string; status: Order['payment_status'] }
  | { type: 'updateFields'; orderId: string; data: UpdateOrderFieldsPayload };

interface OrderStore {
  orders: Order[];
  offlineQueue: PendingAction[];
  isLoading: boolean;
  isSyncing: boolean; // guards against overlapping syncOfflineData runs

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

  reevaluateAllOrders: () => Promise<void>;

  getQuickStats: () => { totalStock: number; lowStockItemsCount: number; outOfStockCount: number };
}

// --- Raw DB row shapes (only what we actually select) ---
interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  price_at_sale: number;
  product?: { name: string | null } | null;
}

interface OrderRow extends Omit<Order, 'items'> {
  items: OrderItemRow[] | null;
}

interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  low_stock_threshold: number;
  tag: ProductData['tag'];
  image_url: string | null;
}

// --- Small shared helpers ---

// Extracts a readable message from a caught value without assuming its shape.
function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

// order_items rows don't have a 'name' column (it's joined in from products),
// so every write path needs to strip it before sending to Supabase.
function toDbItemPayload<T extends { name: string }>(item: T): Omit<T, 'name'> {
  const { name: _name, ...dbItem } = item;
  return dbItem;
}

// IndexedDB storage adapter for Zustand persist middleware
const indexedDBStorage: StateStorage = {
  getItem: async (name) => (await idbGet(name)) ?? null,
  setItem: async (name, value) => idbSet(name, value),
  removeItem: async (name) => idbDel(name),
};

// Single shared client — avoid re-instantiating one per store action.
const supabase = createClient();

// Store
export const useOrderStore = create<OrderStore>()(
  persist(
    (set, get) => ({
      orders: [],
      offlineQueue: [],
      isLoading: false,
      isSyncing: false,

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

        if (navigator.onLine) {
          const { data, error } = await supabase
            .from('orders')
            .select('*, items:order_items(*, product:products(name))')
            .order('due_date', { ascending: true })
            .returns<OrderRow[]>();

          if (!error && data) {
            // Flatten product items
            const formattedOrders: Order[] = data.map((order) => ({
              ...order,
              items: (order.items || []).map((item) => ({
                id: item.id,
                order_id: item.order_id,
                product_id: item.product_id,
                quantity: item.quantity,
                price_at_sale: item.price_at_sale,
                name: item.product?.name || 'Loading Product', // Pull nested name to the top level
              })),
            }));

            set({ orders: formattedOrders, isLoading: false });
            return;
          } else if (error) {
            console.error('Supabase fetch failed:', error.message);
          }
        } else {
          console.log('App is offline. Preserving local cache state.');
        }

        set({ isLoading: false });
      },

      // 2. CREATE ORDER WITH DYNAMIC DEADLINE STOCK RE-ALLOCATION
      createOrder: async (data) => {
        set({ isLoading: true });

        // Check if all items have sufficient stock
        const currentProducts = get().products;
        // Calculate virtual available stock by considering active un-completed orders
        const productStockMap = new Map(
          currentProducts.map((p) => [p.id, Number(p.currentStock ?? 0)])
        );

        // Subtract quantities already reserved by existing 'Ready' orders
        get().orders.forEach((o) => {
          if (o.order_status === 'Ready') {
            o.items?.forEach((item) => {
              const current = productStockMap.get(item.product_id) ?? 0;
              productStockMap.set(item.product_id, Math.max(0, current - Number(item.quantity)));
            });
          }
        });

        // Check if available remaining stock satisfies the new order
        const isStockSufficient = data.items.every((item) => {
          const available = productStockMap.get(item.product_id) ?? 0;
          return available >= item.quantity;
        });

        const initialStatus: Order['order_status'] = isStockSufficient ? 'Ready' : 'In Progress';

        // Generate absolute, secure client UUIDs and unified creation time
        const newOrderId = crypto.randomUUID();

        const orderPayload: Order = {
          id: newOrderId,
          customer_name: data.customer_name,
          customer_phone: data.customer_phone,
          payment_status: 'Unpaid',
          order_status: initialStatus,
          due_date: data.due_date,
          extra_notes: data.extra_notes,
          total_price: data.total_price,
          completed_at: null,
          items: [],
        };

        const itemsPayload: OrderItem[] = data.items.map((item) => ({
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
          const { items, ...dbPayload } = optimisticOrder;

          // Push the base record using our existing permanent client UUID
          const { error: orderErr } = await supabase.from('orders').insert([dbPayload]);
          if (orderErr) throw orderErr;

          // Batch insert the linked items array using the clean database payload
          const dbItemsPayload = items.map(toDbItemPayload);
          const { error: itemsErr } = await supabase.from('order_items').insert(dbItemsPayload);

          if (itemsErr) {
            // Clean up orphaned parent record if child records fail
            await supabase.from('orders').delete().eq('id', newOrderId);
            throw itemsErr;
          }

          // Parallel execution optimizes performance over cellular links (fetch 1x overlap latency)
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);
          await get().reevaluateAllOrders();
          return newOrderId;
        } catch (err) {
          console.error('🚨 Online database write failed:', getErrorMessage(err));
          set({ orders: previousOrders });
          throw err;
        } finally {
          set({ isLoading: false });
        }
      },

      // update order status with stock reallocation and offline queueing
      updateOrderStatus: async (orderId, status) => {
        set({ isLoading: true });
        const { orders, products } = get();
        const targetOrder = orders.find((o) => o.id === orderId);

        if (!targetOrder) {
          set({ isLoading: false });
          return;
        }

        const previousStatus = targetOrder.order_status;
        const newStatus: Order['order_status'] = status;
        const isCompleting = newStatus === 'Done' && previousStatus !== 'Done';
        const isRevertingDone = previousStatus === 'Done' && newStatus !== 'Done';
        const completedAtTimestamp = status === 'Done' ? new Date().toISOString() : null;

        // Snapshots for rollback
        const previousOrders = get().orders;
        const previousProducts = get().products;

        let updatedProducts = [...products];
        const stockChanges: StockChange[] = [];

        // Permanently deduct physical stock on 'Done', or restore stock if un-completing.
        // stockChanges holds the same adjustment as a delta, which is what actually gets
        // sent to the DB (via RPC) so concurrent writers add/subtract instead of overwriting.
        if (isCompleting && targetOrder.items) {
          targetOrder.items.forEach((item) => stockChanges.push({ productId: item.product_id, delta: -item.quantity }));
          updatedProducts = products.map((product) => {
            const item = targetOrder.items.find((i) => i.product_id === product.id);
            return item
              ? { ...product, currentStock: Math.max(0, (product.currentStock ?? 0) - item.quantity) }
              : product;
          });
        } else if (isRevertingDone && targetOrder.items) {
          targetOrder.items.forEach((item) => stockChanges.push({ productId: item.product_id, delta: item.quantity }));
          updatedProducts = products.map((product) => {
            const item = targetOrder.items.find((i) => i.product_id === product.id);
            return item
              ? { ...product, currentStock: (product.currentStock ?? 0) + item.quantity }
              : product;
          });
        }

        // Optimistic Update (Immediate UI response)
        set({
          orders: orders.map((o) =>
            o.id === orderId ? { ...o, order_status: newStatus, completed_at: completedAtTimestamp } : o
          ),
          products: updatedProducts,
        });

        // Immediate virtual stock re-evaluation across remaining active orders
        await get().reevaluateAllOrders();

        // Offline Guard (Queue and return early when offline)
        if (!navigator.onLine) {
          set((state) => ({
            offlineQueue: [
              ...state.offlineQueue,
              { type: 'updateStatus', orderId, status, completedAt: completedAtTimestamp, stockChanges },
            ],
            isLoading: false,
          }));
          return;
        }

        // Online Database Sync
        try {
          const { error: statusErr } = await supabase
            .from('orders')
            .update({ order_status: newStatus, completed_at: completedAtTimestamp })
            .eq('id', orderId);

          if (statusErr) throw statusErr;

          // Sync physical stock updates to Supabase if order was completed/reverted.
          // Sent as deltas (not the absolute currentStock we computed locally) so a
          // concurrent completion on another device can't be silently overwritten.
          for (const change of stockChanges) {
            const { error: stockErr } = await supabase.rpc('adjust_product_stock', {
              p_product_id: change.productId,
              p_delta: change.delta,
            });
            if (stockErr) throw stockErr;
          }
        } catch (err) {
          console.error('🚨 Failed to update status online:', getErrorMessage(err));
          // Roll back to previous snapshots on network failure
          set({
            orders: previousOrders,
            products: previousProducts,
          });
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);
          await get().reevaluateAllOrders();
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

        try {
          const { error } = await supabase
            .from('orders')
            .update({ payment_status: status })
            .eq('id', orderId);

          if (error) throw error;
        } catch (err) {
          console.error('Failed to update payment status details:', getErrorMessage(err));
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
        const currentOrder = previousOrders.find((o) => o.id === id);

        // Process items FIRST so the exact same IDs and names are used everywhere
        const updatedItems: OrderItem[] | null = updatedData.items
          ? updatedData.items.map((i) => ({
              id: i.id || crypto.randomUUID(), // Preserves existing ID, generates new one ONLY for brand new items
              order_id: id,
              product_id: i.product_id,
              name: i.name, // Retain name so the OrderCard doesn't go blank in the UI
              quantity: Number(i.quantity),
              price_at_sale: Number(i.price_at_sale),
            }))
          : null;

        // Recalculate order_status if items changed and order is still active
        let nextStatus = currentOrder?.order_status;
        if (updatedItems && currentOrder && !['Done', 'Canceled'].includes(currentOrder.order_status)) {
          const isStockSufficient = updatedItems.every((item) => {
            const product = previousProducts.find((p) => p.id === item.product_id);
            return product && (product.currentStock ?? 0) >= item.quantity;
          });
          nextStatus = isStockSufficient ? 'Ready' : 'In Progress';
        }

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
                  order_status: nextStatus ?? order.order_status,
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
                  ...(nextStatus ? { order_status: nextStatus } : {}),
                  ...(updatedItems ? { items: updatedItems } : {}),
                },
              },
            ],
            isLoading: false,
          }));
          return;
        }

        // Compute explicit stock shortage flag before sync
        const hasStockShortage = updatedItems
          ? updatedItems.some((item) => {
              const product = previousProducts.find((p) => p.id === item.product_id);
              return !product || (product.currentStock ?? 0) < item.quantity;
            })
          : false;

        // Online supabase sync
        try {
          const { error: orderError } = await supabase
            .from('orders')
            .update({
              customer_name: updatedData.customer_name,
              customer_phone: updatedData.customer_phone,
              extra_notes: updatedData.extra_notes,
              due_date: updatedData.due_date,
              total_price: updatedData.total_price,
              order_status: nextStatus,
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

          // Notify user if stock was insufficient
          if (hasStockShortage) {
            toast.warning('Stock is insufficient for some items. Order status changed to "In Progress".');
          } else {
            toast.success('Order updated successfully!');
          }

          // Re-fetch both orders & products to sync real server IDs and stock levels
          await Promise.all([get().fetchOrders(), get().fetchProducts()]);

          // Editing items changes what this order is virtually claiming, which can
          // bump other orders between Ready/In Progress — recompute the whole board,
          // not just this order's own status.
          await get().reevaluateAllOrders();
        } catch (err) {
          const errorMessage = getErrorMessage(err) || 'Failed to update order.';
          toast.error(`Failed to update order: ${errorMessage}`);

          // Rollback to previous state on failure
          set({
            orders: previousOrders,
            products: previousProducts,
          });

          throw err;
        } finally {
          set({ isLoading: false });
        }
      },

      // 3. BACKGROUND SYNC FLUSH LOOP
      // Processes the queue strictly in order and stops at the first failure, so a later
      // action that depends on an earlier one (e.g. updating an order that hasn't been
      // created yet) can never run ahead of it. isSyncing guards against two overlapping
      // runs (e.g. a reconnect event firing twice) racing on the same queue.
      syncOfflineData: async () => {
        if (!navigator.onLine || get().isSyncing) return;

        const queue = get().offlineQueue;
        if (queue.length === 0) return;

        set({ isSyncing: true });
        console.log(`Connection restored. Syncing ${queue.length} pending transactions...`);

        const processed: PendingAction[] = [];

        for (const action of queue) {
          try {
            switch (action.type) {
              case 'create': {
                const { items, ...dbSyncPayload } = action.order;
                const { error: orderErr } = await supabase.from('orders').insert([dbSyncPayload]);
                if (orderErr) throw orderErr;

                // Strip frontend-only 'name' property during batch sync!
                const dbItemsPayload = action.items.map(toDbItemPayload);
                const { error: itemsErr } = await supabase.from('order_items').insert(dbItemsPayload);
                if (itemsErr) throw itemsErr;

                // Fire stock allocations directly using the shared stable client-side UUID
                await supabase.rpc('handle_deadline_stock_reallocation', { p_order_id: action.order.id });
                break;
              }
              case 'updateStatus': {
                const { error } = await supabase
                  .from('orders')
                  .update({ order_status: action.status, completed_at: action.completedAt })
                  .eq('id', action.orderId);
                if (error) throw error;

                for (const change of action.stockChanges) {
                  const { error: stockErr } = await supabase.rpc('adjust_product_stock', {
                    p_product_id: change.productId,
                    p_delta: change.delta,
                  });
                  if (stockErr) throw stockErr;
                }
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
                    ...(action.data.order_status ? { order_status: action.data.order_status } : {}),
                  })
                  .eq('id', action.orderId);
                if (error) throw error;

                // Synchronize updated order items offline
                if (action.data.items) {
                  const dbItemsPayload = action.data.items.map(toDbItemPayload);
                  const { error: syncErr } = await supabase.rpc('sync_order_items_and_stock', {
                    p_order_id: action.orderId,
                    p_new_items: dbItemsPayload,
                  });
                  if (syncErr) throw syncErr;
                }
                break;
              }
            }

            processed.push(action);
          } catch (singleActionError) {
            console.error(
              `🚨 Offline sync halted on action [${action.type}]. Preserving remaining queue in order:`,
              getErrorMessage(singleActionError)
            );
            // Stop here — later actions may depend on this one (e.g. updating an order
            // this same queue was about to create), so don't attempt them out of order.
            break;
          }
        }

        // Remove only what actually succeeded. Re-reading live state (rather than the
        // `queue` snapshot) means anything the user queued while this sync was running
        // is preserved instead of being wiped out by a stale overwrite.
        set((state) => ({
          offlineQueue: state.offlineQueue.filter((a) => !processed.includes(a)),
          isSyncing: false,
        }));

        await Promise.all([get().fetchOrders(), get().fetchProducts()]);
        await get().reevaluateAllOrders();
      },

      // 4. PRODUCT & INVENTORY ACTIONS
      fetchProducts: async () => {
        set({ isLoadingProducts: true });

        if (!navigator.onLine) {
          console.log('App is offline. Preserving locally cached product list.');
          set({ isLoadingProducts: false });
          return;
        }

        const { data, error } = await supabase
          .from('products')
          .select('*')
          .order('name', { ascending: true })
          .returns<ProductRow[]>();

        if (!error && data) {
          const mappedProducts: ProductData[] = data.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            price: p.price,
            currentStock: Math.max(0, p.stock),
            lowStockThreshold: p.low_stock_threshold,
            tag: p.tag,
            imageUrl: p.image_url,
          }));
          set({ products: mappedProducts, isLoadingProducts: false });
        } else {
          if (error) console.error('Error fetching items:', error.message);
          set({ isLoadingProducts: false });
        }
      },

      updateStockLevel: async (productId, newStock, reason = 'Manual Adjustment') => {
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

        await get().reevaluateAllOrders();

        try {
          const { data: newStockFromDb, error: productError } = (await supabase.rpc(
            'adjust_product_stock',
            {
              p_product_id: productId,
              p_delta: changeAmount,
            }
          )) as { data: number | null; error: { message: string } | null };

          if (productError) throw productError;

          // Reconcile with the DB's authoritative post-update value rather than trusting
          // our own snapshot — another writer may have changed this product's stock
          // between when we read it and when this RPC actually ran.
          const authoritativeStock: number = newStockFromDb ?? updatedStock;
          set((state) => ({
            products: state.products.map((p) =>
              p.id === productId ? { ...p, currentStock: authoritativeStock } : p
            ),
          }));
          await get().reevaluateAllOrders();

          const { error: logError } = await supabase.from('stock_logs').insert([
            {
              product_id: productId,
              old_stock: oldStock,
              new_stock: authoritativeStock,
              change_amount: changeAmount,
              reason: reason,
            },
          ]);

          if (logError) {
            console.warn('Stock updated, but failed to log history:', logError.message);
          }
        } catch (err) {
          const message = getErrorMessage(err);
          console.error('Database counter write failed:', message);
          toast.error(`Failed to update stock: ${message}`);
          set({ products: previousProducts });
          await get().reevaluateAllOrders();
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
          const { error: delError } = await supabase.from('products').delete().eq('id', id);
          if (delError) throw delError;

          toast.success(`Removed ${deletedProduct?.name || 'product'}`);
        } catch (err) {
          // Roll back state if Supabase fails
          set({ products: previousProducts });
          const message = getErrorMessage(err);
          console.error(`Failed to delete product ${id}:`, message);
          toast.error(`Failed to delete product: ${message}`);
        }
      },

      // Recomputes each active order's status from current stock levels, deducting
      // virtually-reserved stock in due-date order and pushing any changes to Supabase.
      reevaluateAllOrders: async () => {
        const { orders, products } = get();

        // Create a working clone of inventory levels
        const productStockMap = new Map(products.map((p) => [p.id, Number(p.currentStock ?? 0)]));

        // Prioritize by due_date
        const sortedOrders = [...orders].sort(
          (a, b) => new Date(a.due_date || 0).getTime() - new Date(b.due_date || 0).getTime()
        );

        // PromiseLike, not Promise: PostgrestFilterBuilder is thenable (has .then()) but
        // isn't a real Promise instance — it's missing .catch()/.finally(), so TS rejects
        // it as a Promise<unknown>. Promise.allSettled accepts PromiseLike just fine.
        const statusUpdates: PromiseLike<unknown>[] = [];

        const updatedOrders = sortedOrders.map((order) => {
          if (order.order_status === 'Done' || order.order_status === 'Canceled') {
            return order;
          }

          // Check if stock satisfies all items in this order
          const sufficientStock = order.items.every((item) => {
            const available = productStockMap.get(item.product_id) ?? 0;
            return available >= Number(item.quantity);
          });

          const newStatus: Order['order_status'] = sufficientStock ? 'Ready' : 'In Progress';

          // Deduct stock if order is fulfilled
          if (sufficientStock) {
            order.items.forEach((item) => {
              const current = productStockMap
              .get(item.product_id) ?? 0;
              
              productStockMap
              .set(item.product_id, current - Number(item.quantity));
            });
          }

          // Queue Supabase update if status changed
          if (order.order_status !== newStatus) {
            statusUpdates.push(
              supabase
              .from('orders')
              .update({ order_status: newStatus })
              .eq('id', order.id)
            );
          }

          return { ...order, order_status: newStatus };
        });

        // Update local Zustand state immediately
        set({ orders: updatedOrders });

        // Execute queued DB updates concurrently
        if (statusUpdates.length > 0) {
          await Promise.allSettled(statusUpdates);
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