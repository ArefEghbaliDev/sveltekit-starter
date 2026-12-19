<script lang="ts">
    import { page } from "$app/state";
    import { Calendar04Icon, Dumbbell01Icon, Home04Icon, User02Icon } from "@hugeicons/core-free-icons";
    import type { IconSvgObject } from "@hugeicons/core-free-icons/types";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";

    const isActive = (link: string) => (link === "/" ? page.url.pathname === "/" : page.url.pathname.startsWith(link));

    let visible = $state(true);
    let lastScrollY = $state(0);
    const scrollThreshold = 10;

    function handleScroll() {
        const currentScrollY = window.scrollY;
        if (Math.abs(currentScrollY - lastScrollY) <= scrollThreshold) return;
        if (currentScrollY <= 0) {
            visible = true;
        } else {
            visible = currentScrollY < lastScrollY;
        }
        lastScrollY = currentScrollY;
    }

    $effect(() => {
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    });
</script>

{#snippet navItem(label: string, icon: IconSvgObject, link: string)}
    <a
        class={cn("flex items-center justify-center gap-1 rounded-full py-1 px-2 text-muted-foreground prose prose-sm", {
            "text-primary": isActive(link),
        })}
        href={link}
    >
        <span
            class={cn("rounded-md p-2 flex items-center justify-center", {
                "bg-accent text-primary": isActive(link),
            })}
        >
            <HugeiconsIcon {icon} size={22} />
        </span>
        {#if isActive(link)}
            {label}
        {/if}
    </a>
{/snippet}

<nav
    class={cn(
        "bg-secondary/90 backdrop-blur-[2px] px-3 py-2 flex items-center justify-around gap-4 fixed bottom-2 inset-x-2 rounded-lg z-20 transition-transform duration-300 ease-out",
        { "translate-y-[100%]": !visible },
    )}
>
    {@render navItem("خانه", Home04Icon, "/")}
    {@render navItem("برنامه", Calendar04Icon, "/plan")}
    {@render navItem("تمرین", Dumbbell01Icon, "/workout")}
    {@render navItem("من", User02Icon, "/profile")}
</nav>
