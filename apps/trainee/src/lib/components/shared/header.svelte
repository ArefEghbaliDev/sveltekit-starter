<script lang="ts">
    import { authClient } from "#lib/auth-client.ts";
    import { Avatar, AvatarFallback, AvatarImage, PwaInstallButton } from "@fitness/ui";

    const hour = new Date().getHours();
    const greeting = hour < 5 ? "شب بخیر" : hour < 12 ? "صبح بخیر" : hour < 17 ? "ظهر بخیر" : hour < 21 ? "عصر بخیر" : "شب بخیر";

    const session = authClient.useSession();
</script>

<header class="flex items-start justify-between">
    {#if $session.data}
        <div class="flex flex-col">
            <p class="prose prose-sm text-muted-foreground leading-none">جمعه، 30 مرداد</p>
            <h2 class="prose prose-lg text-foreground font-medium">
                {`${greeting}, ${$session.data.user.name}`}
            </h2>
        </div>
        <div class="flex items-center gap-2">
            <Avatar class="w-10 h-10">
                <AvatarImage src={$session.data.user.image} />
                <AvatarFallback>م ع</AvatarFallback>
            </Avatar>
            <PwaInstallButton />
        </div>
    {/if}
</header>
