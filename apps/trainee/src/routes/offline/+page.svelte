<script lang="ts">
    import { Button } from "@fitness/ui";

    function retry() {
        window.location.reload();
    }
</script>

<svelte:head>
    <title>اتصال برقرار نیست | GymLab</title>
</svelte:head>

<div class="min-h-dvh flex flex-col items-center justify-center gap-4 px-8 text-center">
    <img src="/icons/pwa-192x192.png" alt="GymLab" width="96" height="96" class="rounded-3xl" />
    <h1 class="text-xl font-bold">اتصال اینترنت برقرار نیست</h1>
    <p class="text-muted-foreground max-w-sm text-sm leading-7">برای ادامه، اتصال خود را بررسی کنید و دوباره تلاش کنید.</p>
    <Button class="mt-2" onclick={retry}>تلاش دوباره</Button>
</div>
