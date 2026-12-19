<script lang="ts">
    import {
        Drawer,
        DrawerContent,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
        Item,
        ItemContent,
        ItemMedia,
        ItemTitle,
    } from "@fitness/ui";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { CheckIcon, ChevronDownIcon } from "@hugeicons/core-free-icons";
    import { cn } from "#lib/utils.ts";

    type Props = {
        onSelect: (value: string) => void;
    };

    let { onSelect }: Props = $props();

    let open = $state<boolean>(false);
    let selected = $state<string | null>(null);

    function onOpenChange(value: boolean) {
        open = value;
    }

    function handleSelect(value: string) {
        onSelect(value);
        selected = value;
        open = false;
    }

    const PROVINCE_LIST: { value: string; label: string }[] = [
        { value: "آذربایجان شرقی", label: "آذربایجان شرقی" },
        { value: "آذربایجان غربی", label: "آذربایجان غربی" },
        { value: "اردبیل", label: "اردبیل" },
        { value: "اصفهان", label: "اصفهان" },
        { value: "البرز", label: "البرز" },
        { value: "ایلام", label: "ایلام" },
        { value: "بوشهر", label: "بوشهر" },
        { value: "تهران", label: "تهران" },
        { value: "چهارمحال و بختیاری", label: "چهارمحال و بختیاری" },
        { value: "خراسان جنوبی", label: "خراسان جنوبی" },
        { value: "خراسان رضوی", label: "خراسان رضوی" },
        { value: "خراسان شمالی", label: "خراسان شمالی" },
        { value: "خوزستان", label: "خوزستان" },
        { value: "زنجان", label: "زنجان" },
        { value: "سمنان", label: "سمنان" },
        { value: "سیستان و بلوچستان", label: "سیستان و بلوچستان" },
        { value: "فارس", label: "فارس" },
        { value: "قزوین", label: "قزوین" },
        { value: "قم", label: "قم" },
        { value: "کردستان", label: "کردستان" },
        { value: "کرمان", label: "کرمان" },
        { value: "کرمانشاه", label: "کرمانشاه" },
        { value: "کهگیلویه و بویراحمد", label: "کهگیلویه و بویراحمد" },
        { value: "گلستان", label: "گلستان" },
        { value: "لرستان", label: "لرستان" },
        { value: "گیلان", label: "گیلان" },
        { value: "مازندران", label: "مازندران" },
        { value: "مرکزی", label: "مرکزی" },
        { value: "هرمزگان", label: "هرمزگان" },
        { value: "همدان", label: "همدان" },
        { value: "یزد", label: "یزد" },
    ];
</script>

<Drawer {open} {onOpenChange}>
    <DrawerTrigger
        type="button"
        class={cn("min-w-full", {
            "text-foreground": !!selected,
        })}
    >
        {#if selected !== null}
            {selected}
        {:else}
            {"انتخاب استان"}
        {/if}
        <HugeiconsIcon icon={ChevronDownIcon} size={16} />
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>انتخاب استان</DrawerTitle>
        </DrawerHeader>
        <div class="flex flex-col gap-2 flex-1 overflow-y-auto min-h-0 shrink-0">
            {#each PROVINCE_LIST as province}
                <Item
                    as="button"
                    type="button"
                    aria-pressed={selected === province.value}
                    onclick={() => handleSelect(province.value)}
                >
                    {#if selected && selected === province.value}
                        <ItemMedia>
                            <HugeiconsIcon icon={CheckIcon} size={20} class="text-foreground" />
                        </ItemMedia>
                    {/if}
                    <ItemContent>
                        <ItemTitle>{province.label}</ItemTitle>
                    </ItemContent>
                </Item>
            {/each}
        </div>
    </DrawerContent>
</Drawer>
