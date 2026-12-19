export { cn } from "cn";

const faDate = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" });

/** Formats a date (Date or ISO string) with the Farsi calendar, e.g. "۲۷ مهر ۱۴۰۵". */
export function formatFaDate(date: Date | string | null | undefined): string {
    if (date === null || date === undefined) return "—";
    return faDate.format(typeof date === "string" ? new Date(date) : date);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, "child"> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, "children"> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
