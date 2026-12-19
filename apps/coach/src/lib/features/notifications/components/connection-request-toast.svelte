<script lang="ts">
    import { NotificationToast } from "@fitness/ui";
    import { User03Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { ConnectionRequestNotification } from "../types.ts";

    let { notification, closeToast }: { notification: ConnectionRequestNotification; closeToast?: () => void } = $props();
</script>

<NotificationToast title={notification.title} message={notification.message} href={notification.href} {closeToast}>
    <HugeiconsIcon icon={User03Icon} size={20} />
</NotificationToast>
