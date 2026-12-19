<script lang="ts">
    import { onMount } from "svelte";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Home04Icon, SmartPhone01Icon, WifiError01Icon } from "@hugeicons/core-free-icons";
    import {
        Drawer,
        DrawerContent,
        DrawerDescription,
        DrawerFooter,
        DrawerHeader,
        DrawerTitle,
    } from "#ui/components/ui/drawer/index.js";
    import { Button } from "#ui/components/ui/button/index.js";
    import { pwaInstall } from "./state.svelte.ts";

    interface InstallPromptEvent extends Event {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
    }

    const DISMISSED_KEY = "gymlab:install-dismissed";
    const DISMISS_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
    const OPEN_DELAY_MS = 3000;

    const BENEFITS = [
        { icon: Home04Icon, label: "دسترسی سریع از صفحهٔ اصلی گوشی" },
        { icon: SmartPhone01Icon, label: "بدون نوار مرورگر، تمام‌صفحه" },
        { icon: WifiError01Icon, label: "کار در حالت آفلاین" },
    ];

    let { appName = "GymLab", hidden = false }: { appName?: string; hidden?: boolean } = $props();

    let deferred = $state<InstallPromptEvent | null>(null);
    let iosHint = $state(false);
    let installing = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function isDismissed() {
        try {
            const raw = localStorage.getItem(DISMISSED_KEY);
            if (!raw) return false;
            const dismissedAt = Number(raw);
            if (!Number.isFinite(dismissedAt)) return false;
            return Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;
        } catch {
            // storage can be unavailable (private mode); keep the prompt available
            return false;
        }
    }

    function forgetDismissal() {
        try {
            localStorage.removeItem(DISMISSED_KEY);
        } catch {
            // nothing to clean up
        }
    }

    function closeAndDismiss() {
        pwaInstall.open = false;
        if (installing) return;
        deferred = null;
        try {
            localStorage.setItem(DISMISSED_KEY, String(Date.now()));
        } catch {
            // the drawer simply shows again on the next visit
        }
    }

    function onOpenChange(next: boolean) {
        if (next) {
            pwaInstall.open = true;
        } else {
            closeAndDismiss();
        }
    }

    async function install() {
        const event = deferred;
        if (!event) return;
        installing = true;
        deferred = null;
        pwaInstall.open = false;
        try {
            await event.prompt();
            const { outcome } = await event.userChoice;
            if (outcome === "accepted") forgetDismissal();
        } finally {
            installing = false;
        }
    }

    onMount(() => {
        if (!("serviceWorker" in navigator)) return;
        if (window.matchMedia("(display-mode: standalone)").matches) return;

        function scheduleOpen() {
            if (timer) return;
            timer = setTimeout(() => {
                if (!hidden && !isDismissed()) pwaInstall.open = true;
            }, OPEN_DELAY_MS);
        }

        function onBeforeInstall(event: Event) {
            event.preventDefault();
            deferred = event as InstallPromptEvent;
            scheduleOpen();
        }

        function onInstalled() {
            pwaInstall.open = false;
            deferred = null;
            forgetDismissal();
        }

        window.addEventListener("beforeinstallprompt", onBeforeInstall);
        window.addEventListener("appinstalled", onInstalled);

        // iOS Safari never fires `beforeinstallprompt`, so guide the user manually.
        iosHint = /iphone|ipad|ipod/i.test(navigator.userAgent);
        if (iosHint) scheduleOpen();

        return () => {
            if (timer) clearTimeout(timer);
            window.removeEventListener("beforeinstallprompt", onBeforeInstall);
            window.removeEventListener("appinstalled", onInstalled);
        };
    });
</script>

<Drawer bind:open={pwaInstall.open} {onOpenChange}>
    <DrawerContent class="data-[vaul-drawer-direction=bottom]:h-auto">
        <DrawerHeader class="items-center text-center">
            <img src="/icons/pwa-192x192.png" alt="" width="64" height="64" class="mt-1 size-16 rounded-2xl" />
            <DrawerTitle>نصب {appName}</DrawerTitle>
            <DrawerDescription>
                {#if iosHint}
                    برای نصب، این مراحل را در سافاری انجام بده.
                {:else}
                    {appName} را مثل یک اپلیکیشن روی گوشی‌ات داشته باش.
                {/if}
            </DrawerDescription>
        </DrawerHeader>
        <div class="flex flex-col gap-3 px-4 py-3">
            <ul class="flex flex-col gap-3">
                {#each BENEFITS as benefit (benefit.label)}
                    <li class="flex items-center gap-3">
                        <span class="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
                            <HugeiconsIcon icon={benefit.icon} size={20} />
                        </span>
                        <span class="text-sm">{benefit.label}</span>
                    </li>
                {/each}
            </ul>
            {#if iosHint}
                <ol class="text-muted-foreground list-decimal space-y-1.5 ps-5 text-sm leading-6">
                    <li>دکمهٔ اشتراک‌گذاری را در سافاری بزنید.</li>
                    <li>«افزودن به صفحهٔ اصلی» را انتخاب کنید.</li>
                    <li>دکمهٔ «افزودن» را بزنید.</li>
                </ol>
            {/if}
        </div>
        <DrawerFooter class="pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {#if iosHint}
                <Button type="button" variant="outline" class="w-full" onclick={closeAndDismiss}>بستن</Button>
            {:else}
                <Button type="button" class="w-full" onclick={install}>نصب</Button>
                <Button type="button" variant="outline" class="w-full" onclick={closeAndDismiss}>بعداً</Button>
            {/if}
        </DrawerFooter>
    </DrawerContent>
</Drawer>
