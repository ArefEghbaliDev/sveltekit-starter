import type { PlanDuration } from "./types.ts";

export function formatPrice(price: number) {
    return `${price.toLocaleString("fa-IR")} تومان`;
}

export function planPriceLabel(plan: { duration: PlanDuration; price: number }) {
    return plan.duration === "trial" ? "رایگان" : formatPrice(plan.price);
}
