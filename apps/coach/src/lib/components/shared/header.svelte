<script lang="ts">
    import { authClient } from "#lib/auth-client.ts";
    import { PwaInstallButton } from "@fitness/ui";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";

    const hour = new Date().getHours();
    const greeting = hour < 5 ? "شب بخیر" : hour < 12 ? "صبح بخیر" : hour < 17 ? "ظهر بخیر" : hour < 21 ? "عصر بخیر" : "شب بخیر";

    const session = authClient.useSession();
</script>

<div class="flex items-start justify-between p-4 pb-0">
    <div class="flex flex-col">
        <p class="prose prose-sm leading-none text-muted-foreground">{greeting}</p>
        {#if $session.data}
            <p class="prose-lg text-foreground font-medium">{$session.data.user.name}</p>
        {/if}
    </div>
    <div class="flex items-center gap-2">
        <NotificationBell />
        <PwaInstallButton />
    </div>
</div>
