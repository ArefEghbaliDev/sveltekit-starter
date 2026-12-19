<script lang="ts">
    import {
        Button,
        buttonVariants,
        Drawer,
        DrawerContent,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        Item,
        ItemContent,
        ItemMedia,
        ItemTitle,
        Skeleton,
    } from "@fitness/ui";
    import { BadgeAlertIcon, CheckIcon, FilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { getCategories } from "../data.remote";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import { cn } from "cn";

    type Props = {
        selected: string;
    };

    let search = $state<string>("");
    let open = $state<boolean>(false);

    let { selected = $bindable() }: Props = $props();

    const categories = getCategories();

    function select(categoryId: string) {
        selected = categoryId;
        open = false;
    }
</script>

<Drawer bind:open>
    <DrawerTrigger
        class={cn(
            buttonVariants({
                variant: "outline",
                size: "icon-lg",
            }),
            "rounded-lg relative",
        )}
    >
        <HugeiconsIcon icon={FilterIcon} />
        {#if selected !== "all"}
            <span class="absolute w-2 h-2 rounded-full bg-primary top-0 right-0"></span>
        {/if}
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>دسته بندی ها</DrawerTitle>
        </DrawerHeader>
        <div class="p-4">
            <InputGroup>
                <InputGroupAddon>
                    <HugeiconsIcon icon={Search01Icon} size={20} class="text-primary" />
                </InputGroupAddon>
                <InputGroupInput placeholder="جستجوی حرکت یا دسته‌بندی" bind:value={search} />
            </InputGroup>
            {#if categories.error}
                <EmptyState icon={BadgeAlertIcon} title="خطایی رخ داد" description="بعد از چند دقیقه دوباره امتحان کن">
                    <Button onclick={() => categories.refresh()}>امتحان دوباره</Button>
                </EmptyState>
            {:else if categories.loading}
                <Skeleton class="w-full h-8" />
                <Skeleton class="w-full h-8" />
                <Skeleton class="w-full h-8" />
                <Skeleton class="w-full h-8" />
            {:else}
                <Item onclick={() => select("all")}>
                    <ItemMedia>
                        {#if selected === "all"}
                            <HugeiconsIcon icon={CheckIcon} size={20} />
                        {/if}
                    </ItemMedia>
                    <ItemContent>
                        <ItemTitle>همه</ItemTitle>
                    </ItemContent>
                </Item>
                {#each categories.current as category (category.id)}
                    <Item onclick={() => select(category.id)}>
                        <ItemMedia>
                            {#if selected === category.id}
                                <HugeiconsIcon icon={CheckIcon} size={20} />
                            {/if}
                        </ItemMedia>
                        <ItemContent>
                            <ItemTitle>{category.name}</ItemTitle>
                        </ItemContent>
                    </Item>
                {/each}
            {/if}
        </div>
    </DrawerContent>
</Drawer>
