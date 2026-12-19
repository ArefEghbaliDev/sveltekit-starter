import type { Component } from "svelte";
import { toast } from "@fitness/ui";
import PlanAssignedToast from "./components/plan-assigned-toast.svelte";
import type { Notification } from "./types.ts";

/** Maps each notification type to the component that renders it. */
const renderers: {
    [K in Notification["type"]]: Component<{
        notification: Extract<Notification, { type: K }>;
        closeToast?: () => void;
    }>;
} = {
    "plan-assigned": PlanAssignedToast,
};

/** Shows `notification` as a toast, rendered by the component registered for its type. */
export function showNotification(notification: Notification): void {
    const render = renderers[notification.type] as Component<{
        notification: Notification;
        closeToast?: () => void;
    }>;

    toast.dismiss(notification.id);
    toast(render, {
        id: notification.id,
        duration: 5000,
        componentProps: { notification },
    });
}
