<script lang="ts">
    import { Button } from "@fitness/ui";
    import { fly } from "svelte/transition";

    const links = [
        { label: "برنامه‌ها", href: "#programs" },
        { label: "برای ورزشکاران", href: "#athletes" },
        { label: "برای مربیان", href: "#coaches" },
    ];
    let open = $state(false);
</script>

<header
    class="sticky top-0 z-40 -mx-4 bg-background/85 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 backdrop-blur sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-6 lg:pb-0 lg:backdrop-blur-none"
>
    <nav class="flex min-h-14 items-center gap-4 lg:gap-8" aria-label="ناوبری اصلی">
        <Button href="/login" class="h-11 px-5 text-base font-bold lg:h-14 lg:px-6">ساخت حساب</Button>
        <a href="/login" class="hidden text-sm font-medium sm:block">ورود</a>
        <ul class="hidden items-center gap-8 md:flex lg:gap-10">
            {#each links as link}
                <li>
                    <a
                        href={link.href}
                        class="relative text-sm font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform hover:text-primary hover:after:scale-x-100 focus-visible:after:scale-x-100"
                        >{link.label}</a
                    >
                </li>
            {/each}
        </ul>
        <a href="/" class="mr-auto inline-flex items-start gap-1 text-2xl font-bold lg:text-[28px]" dir="ltr" aria-label="GymLab">
            <img src="/images/logo.png" width="72px" alt="GymLab" class="lg:w-23" />
        </a>
        <button
            type="button"
            class="inline-flex size-11 items-center justify-center rounded-full border border-border md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label="منو"
            onclick={() => (open = !open)}
        >
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                {#if open}<path d="M6 6l12 12M18 6L6 18" />{:else}<path d="M4 7h16M4 12h16M4 17h16" />{/if}
            </svg>
        </button>
    </nav>
    {#if open}
        <ul
            id="mobile-menu"
            class="mt-3 flex flex-col rounded-lg border border-border bg-card p-2 md:hidden"
            in:fly={{ y: -8, duration: 180 }}
        >
            {#each [...links, { label: "ورود", href: "/login" }] as link}
                <li>
                    <a
                        href={link.href}
                        class="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors active:bg-muted"
                        onclick={() => (open = false)}>{link.label}</a
                    >
                </li>
            {/each}
        </ul>
    {/if}
</header>
