<script lang="ts">
    import { NotificationToast } from "@fitness/ui";
    import { Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PlanAssignedNotification } from "../types.ts";

    let { notification, closeToast }: { notification: PlanAssignedNotification; closeToast?: () => void } = $props();

    const icon = $derived(notification.planType === "diet" ? Restaurant01Icon : Dumbbell01Icon);
</script>

<NotificationToast title={notification.title} message={notification.message} href={notification.href} {closeToast}>
    <HugeiconsIcon {icon} size={20} />
</NotificationToast>
