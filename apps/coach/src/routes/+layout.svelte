<script lang="ts">
    import "@fitness/theme/app.css";
    import favicon from "#lib/assets/favicon.svg";
    import { PwaInstallPrompt, PwaUpdatePrompt, Toaster, handlePageTransition } from "@fitness/ui";
    import { onNavigate } from "$app/navigation";
    import { page } from "$app/state";
    import { onMount } from "svelte";
    import type { LayoutProps } from "./$types";
    import NotificationWatcher from "#lib/features/notifications/components/notification-watcher.svelte";

    let { children }: LayoutProps = $props();

    const tabs = ["/", "/plans", "/movements", "/trainees", "/profile"];

    onNavigate((navigation) => handlePageTransition(navigation, { tabs }));

    const showNotifications = $derived(page.url.pathname !== "/onboarding" && page.url.pathname !== "/subscription");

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

<Toaster />
<Toaster id="notifications" position="top-center" offset="5rem" visibleToasts={2} closeButton pauseWhenPageIsHidden />
{#if showNotifications}
    <NotificationWatcher />
{/if}
<main class="min-h-dvh flex flex-col">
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
<PwaInstallPrompt appName="GymLab Coach" hidden={!showNotifications} />
