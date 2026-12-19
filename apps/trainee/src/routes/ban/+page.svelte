<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { BanIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        Button,
        buttonVariants,
        Drawer,
        DrawerContent,
        DrawerDescription,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
    } from "@fitness/ui";
    import { cn } from "cn";
    import type { PageProps } from "./$types";

    const { data }: PageProps = $props();

    let open = $state<boolean>(false);

    // While banned every other endpoint is blocked, so re-check this page's
    // data to notice when the coach lifts the ban and the guard sends us home.
    $effect(() => {
        const interval = setInterval(() => void refreshAll(), 10_000);

        return () => clearInterval(interval);
    });

    function checkOnVisible() {
        if (document.visibilityState === "visible") void refreshAll();
    }
</script>

<svelte:document onvisibilitychange={checkOnVisible} />

<svelte:head>
    <title>حساب مسدود شده | GymLab</title>
</svelte:head>

<div class="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
    <span class="w-16 h-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center" aria-hidden="true">
        <HugeiconsIcon icon={BanIcon} size={32} />
    </span>
    <h1 class="text-xl font-bold text-foreground leading-8">شما توسط مربی خود مسدود شده‌اید</h1>
    {#if data.reason}
        <div class="w-full max-w-sm rounded-xl border border-border bg-card p-4 text-right">
            <p class="text-sm text-muted-foreground">دلیل مسدودسازی</p>
            <p class="text-foreground font-medium mt-1 leading-7" dir="auto">{data.reason}</p>
        </div>
    {/if}
    {#if data.hasCoach}
        <Drawer bind:open>
            <DrawerTrigger
                class={cn(buttonVariants({ variant: "destructive" }), "w-full max-w-sm")}
                aria-label="قطع ارتباط با مربی"
            >
                قطع ارتباط با مربی
            </DrawerTrigger>
            <DrawerContent>
                <DrawerHeader>
                    <DrawerTitle>قطع ارتباط با مربی</DrawerTitle>
                    <DrawerDescription>
                        با قطع ارتباط، محدودیت حسابت برداشته می‌شود، برنامه فعالت پایان پیدا می‌کند و می‌تونی به مربی دیگه‌ای وصل
                        بشی. تاریخچه برنامه‌هات باقی می‌مونه.
                    </DrawerDescription>
                </DrawerHeader>
                <div class="p-4 flex flex-col flex-1">
                    <form method="POST" action="?/disconnect" class="mt-auto w-full">
                        <Button type="submit" variant="destructive" class="w-full">تایید و قطع ارتباط</Button>
                    </form>
                </div>
            </DrawerContent>
        </Drawer>
    {/if}
</div>
