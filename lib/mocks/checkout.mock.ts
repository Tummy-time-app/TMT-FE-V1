import { mockCreateOrder } from "@/lib/mocks/orders.mock";
import { computeCashback } from "@/features/rewards/constants";
import type { CartInput, CheckoutInput, CheckoutResult, Payment, Quote, Receipt } from "@/features/checkout/types";

/**
 * DEVELOPMENT MOCK, not a production code path. Prices the cart from the
 * client's own preview lines; the real quote comes from restaurant-service.
 * Every payment succeeds immediately.
 */
export interface MockCartPreview {
  name: string;
  unitPrice: number;
}

const DELIVERY_FEE = 1000;
const SERVICE_FEE = 1000;
const VAT_RATE_PCT = 7.5;

let saved: { cart: CartInput; preview: MockCartPreview[]; quote: Quote } | null = null;
const settled = new Map<string, CheckoutResult>();
const receipts = new Map<string, Receipt>();

export async function mockSaveCart(cart: CartInput, preview: MockCartPreview[]): Promise<Quote> {
  const subtotal = cart.items.reduce((sum, line, i) => sum + preview[i].unitPrice * line.quantity, 0);
  const taxable = subtotal + DELIVERY_FEE + SERVICE_FEE;
  const vatAmount = Math.round(taxable * VAT_RATE_PCT) / 100;
  const quote: Quote = {
    restaurant: { id: cart.restaurantId, name: "", isOpen: true, storeStatus: "OPEN" },
    zoneStatus: "active",
    unavailableItems: [],
    pricing: {
      subtotal,
      discountAmount: 0,
      deliveryFee: DELIVERY_FEE,
      serviceFee: SERVICE_FEE,
      vatRatePct: VAT_RATE_PCT,
      vatAmount,
      totalAmount: taxable + vatAmount,
      expectedCashback: computeCashback(subtotal),
      minimumOrder: 0,
      minimumOrderShortfall: 0,
    },
    eta: { totalMinutes: 40 },
    promotionApplied: null,
    promoError: cart.promoCode ? "Promotion code not found for this vendor." : null,
  };
  saved = { cart, preview, quote };
  return quote;
}

export async function mockCheckout(userId: string, input: Omit<CheckoutInput, "idempotencyKey">): Promise<CheckoutResult> {
  if (!saved) throw { status: 400, message: "Your cart is empty." };
  const { cart, preview, quote } = saved;
  const total = quote.pricing.totalAmount;
  const walletPortion = input.paymentMethod === "wallet" ? total : (input.walletAmount ?? 0);
  const reference = `TMT_PAY_${crypto.randomUUID().slice(0, 8)}`;
  const order = await mockCreateOrder({
    customerId: userId,
    restaurantId: cart.restaurantId,
    items: cart.items.map((line, i) => ({
      menuItemId: line.menuItemId,
      name: preview[i].name,
      quantity: line.quantity,
      unitPrice: preview[i].unitPrice,
      specialInstructions: line.specialInstructions,
    })),
    subtotalAmount: quote.pricing.subtotal,
    deliveryFee: quote.pricing.deliveryFee,
    serviceFee: quote.pricing.serviceFee,
    vatAmount: quote.pricing.vatAmount ?? 0,
    totalAmount: total,
    walletPortion,
    paymentReference: reference,
    deliveryAddress: input.deliveryAddress,
  });
  const payment: Payment = {
    id: crypto.randomUUID(),
    reference,
    provider: "mock",
    status: "successful",
    amountTotal: total,
    walletPortion,
    gatewayPortion: total - walletPortion,
  };
  const result: CheckoutResult = { payment, order };
  settled.set(reference, result);
  receipts.set(reference, {
    orderId: order.id,
    paymentReference: reference,
    amountTotal: total,
    walletPortion,
    gatewayPortion: total - walletPortion,
    method: input.paymentMethod,
    status: "successful",
    paidAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  });
  saved = null;
  return result;
}

export async function mockReconcilePayment(reference: string): Promise<CheckoutResult> {
  const result = settled.get(reference);
  if (!result) throw { status: 404, message: "Payment not found." };
  return result;
}

export async function mockGetReceipt(reference: string): Promise<Receipt> {
  const receipt = receipts.get(reference);
  if (!receipt) throw { status: 404, message: "Payment receipt not found." };
  return receipt;
}
