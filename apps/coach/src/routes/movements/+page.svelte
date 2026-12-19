<script lang="ts">
    import { PlusIcon, Search01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import { Button, InputGroup, InputGroupAddon, InputGroupInput } from "@fitness/ui";

    import { CategoryFilter, MovementsList } from "#lib/features/movement/index.ts";

    let search = $state("");
    let activeTab = $state("all");
    let activeSource = $state<"mine" | "public">("mine");
</script>

<svelte:head>
    <title>حرکت‌ها | GymLab</title>
</svelte:head>

<main class="pb-28">
    <Header />
    <div class="flex items-center justify-between p-4">
        <p class="prose prose-2xl text-foreground font-bold">حرکت‌ها</p>
        <Button type="button" variant="default" size="icon-lg" href="/movements/create">
            <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={2} />
        </Button>
    </div>
    <div class="flex flex-col gap-4 p-4 pt-0">
        <div class="flex items-center justify-between gap-2">
            <CategoryFilter bind:selected={activeTab} />
            <InputGroup>
                <InputGroupAddon>
                    <HugeiconsIcon icon={Search01Icon} size={20} class="text-primary" />
                </InputGroupAddon>
                <InputGroupInput placeholder="جستجوی حرکت یا دسته‌بندی" bind:value={search} />
            </InputGroup>
        </div>
        <div class="flex gap-1 rounded-md bg-secondary p-1 border">
            <Button
                type="button"
                variant={activeSource === "mine" ? "default" : "ghost"}
                size="sm"
                onclick={() => (activeSource = "mine")}
                class="flex-1"
            >
                حرکت های من
            </Button>
            <Button
                type="button"
                variant={activeSource === "public" ? "default" : "ghost"}
                size="sm"
                onclick={() => (activeSource = "public")}
                class="flex-1"
            >
                حرکت‌های عمومی
            </Button>
        </div>
        <MovementsList category={activeTab} {search} source={activeSource} />
    </div>
</main>
<BottomNavbar />
