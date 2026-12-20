import type { OrderSource, PaymentMethod, PaymentStatus } from "@/lib/constants";

export type { OrderSource, PaymentMethod, PaymentStatus };

export interface Customer {
  id: number;
  name: string;
  /** Normalised local format, e.g. 01711000001 */
  phone: string;
  address: string;
  createdAt: string;
}

export interface Product {
  id: number;
  sku: string;
  title: string;
  /** Unit price in BDT */
  unitPrice: number;
  /** Units currently available */
  stock: number;
}

export interface OrderItem {
  productId: number;
  sku: string;
  title: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** Full order as returned right after creation. */
export interface Order {
  id: number;
  /** e.g. ORD-1001 */
  orderCode: string;
  source: OrderSource;
  customer: Pick<Customer, "id" | "name" | "phone">;
  items: OrderItem[];
  totalQuantity: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  dueAmount: number;
  createdAt: string;
}

/** One row of the unified order listing. */
export interface OrderListItem {
  id: number;
  orderCode: string;
  source: OrderSource;
  customer: Pick<Customer, "id" | "name" | "phone">;
  primaryItemTitle: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  dueAmount: number;
  createdAt: string;
}
