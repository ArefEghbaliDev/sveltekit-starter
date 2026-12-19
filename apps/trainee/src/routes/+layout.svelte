<script lang="ts">
    import "@fitness/theme/app.css";
    import favicon from "#lib/assets/favicon.svg";
    import { PwaInstallPrompt, PwaUpdatePrompt, Toaster, handlePageTransition } from "@fitness/ui";
    import { onNavigate } from "$app/navigation";
    import { page } from "$app/state";
    import { cn } from "cn";
    import { onMount } from "svelte";
    import type { LayoutProps } from "./$types";
    import { AccountStatusWatcher } from "#lib/features/account/index.ts";
    import NotificationWatcher from "#lib/features/notifications/components/notification-watcher.svelte";

    let { children }: LayoutProps = $props();

    const tabs = ["/", "/plan", "/workout", "/profile"];

    onNavigate((navigation) => handlePageTransition(navigation, { tabs, skip: ["/ban", "/offline"] }));

    // The onboarding screen has no bottom navbar, so it does not need navbar padding
    const isOnboarding = $derived(page.url.pathname === "/onboarding");

    // The ban page polls for its own updates (all remote calls are blocked while
    // banned) and the offline page is prerendered, so neither needs the watchers.
    const showWatchers = $derived(page.url.pathname !== "/ban" && page.url.pathname !== "/offline");

    let needRefresh = $state(false);
    let updateSW: (reloadPage?: boolean) => Promise<void> = async () => {};

    onMount(() => {
        if (!("serviceWorker" in navigator)) return;

        let interval: ReturnType<typeof setInterval> | undefined;

        import("virtual:pwa-register").then(({ registerSW }) => {
            updateSW = registerSW({
                immediate: true,
                onNeedRefresh() {
                    needRefresh = true;
                },
                onRegisteredSW(_swUrl, registration) {
                    if (!registration) return;
                    interval = setInterval(
                        async () => {
                            if (registration.installing || !navigator.onLine) return;
                            await registration.update();
                        },
                        60 * 60 * 1000,
                    );
                },
            });
        });

        return () => clearInterval(interval);
    });
</script>

<svelte:head>
    <link rel="icon" href={favicon} />
</svelte:head>

<Toaster position="top-center" offset="1rem" />

{#if showWatchers}
    <AccountStatusWatcher />
    <NotificationWatcher />
{/if}

<main
    class={cn("flex flex-col max-w-lg lg:mx-auto", {
        "pb-[calc(5rem+env(safe-area-inset-bottom))] min-h-dvh": !isOnboarding,
    })}
>
    {@render children()}
</main>

<div class="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-lg flex-col gap-2">
    <PwaUpdatePrompt
        open={needRefresh}
        onupdate={() => {
            needRefresh = false;
            updateSW(true);
        }}
        ondismiss={() => (needRefresh = false)}
    />
</div>
<PwaInstallPrompt appName="GymLab Trainee" hidden={isOnboarding || !showWatchers} />
