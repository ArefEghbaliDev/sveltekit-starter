<script lang="ts">
    import {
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
    } from "@fitness/ui";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { CheckIcon, ChevronDownIcon, Search01Icon } from "@hugeicons/core-free-icons";
    import { getCities } from "#lib/data/provinces-cities.ts";
    import { cn } from "#lib/utils.ts";

    type Props = {
        onSelect: (value: string) => void;
        province: string;
        value: string;
    };

    let { onSelect, province, value }: Props = $props();

    let open = $state<boolean>(false);
    let search = $state<string>("");

    function normalize(text: string): string {
        return text.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\s/g, "");
    }

    const cities = $derived(getCities(province));
    const query = $derived(normalize(search));
    const filteredCities = $derived(cities.filter((city) => normalize(city).includes(query)));

    function onOpenChange(next: boolean) {
        open = next;
        if (!next) search = "";
    }

    function handleSelect(city: string) {
        onSelect(city);
        search = "";
        open = false;
    }
</script>

<Drawer {open} {onOpenChange}>
    <DrawerTrigger
        type="button"
        disabled={!province}
        class={cn("min-w-full", {
            "text-foreground": !!value,
        })}
    >
        {#if value}
            {value}
        {:else if province}
            انتخاب شهر
        {:else}
            ابتدا استان را انتخاب کنید
        {/if}
        <HugeiconsIcon icon={ChevronDownIcon} size={16} />
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>انتخاب شهر</DrawerTitle>
        </DrawerHeader>
        <div class="px-4 pb-4">
            <InputGroup>
                <InputGroupAddon>
                    <HugeiconsIcon icon={Search01Icon} size={18} class="text-primary" />
                </InputGroupAddon>
                <InputGroupInput type="search" placeholder="جستجوی شهر ..." aria-label="جستجوی شهر" bind:value={search} />
            </InputGroup>
        </div>
        <div class="flex flex-col gap-2 flex-1 overflow-y-auto min-h-0 shrink-0">
            {#each filteredCities as city (city)}
                <Item as="button" type="button" aria-pressed={value === city} onclick={() => handleSelect(city)}>
                    {#if value === city}
                        <ItemMedia>
                            <HugeiconsIcon icon={CheckIcon} size={20} class="text-foreground" />
                        </ItemMedia>
                    {/if}
                    <ItemContent>
                        <ItemTitle>{city}</ItemTitle>
                    </ItemContent>
                </Item>
            {:else}
                <p class="py-8 text-center prose prose-sm text-muted-foreground">شهری با این نام پیدا نشد</p>
            {/each}
        </div>
    </DrawerContent>
</Drawer>
