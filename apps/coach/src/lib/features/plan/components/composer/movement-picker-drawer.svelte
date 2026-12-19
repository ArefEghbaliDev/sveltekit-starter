<script lang="ts">
    import { PlusIcon, Search01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        Button,
        Drawer,
        DrawerContent,
        DrawerFooter,
        DrawerHeader,
        DrawerTitle,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
    } from "@fitness/ui";
    import { cn } from "cn";
    import MovementPickerList from "./movement-picker-list.svelte";

    type Source = "mine" | "library";

    type Props = {
        open: boolean;
        title: string;
        selectedMovements?: { id: string; name: string }[];
        onpick: (movement: { id: string; name: string }) => void;
    };

    let { open = $bindable(false), title, selectedMovements = [], onpick }: Props = $props();

    let search = $state("");
    let source = $state<Source>("mine");
    const selectedCount = $derived(selectedMovements.length);

    function changeSource(next: Source) {
        if (next === source) return;
        source = next;
        search = "";
    }

    $effect(() => {
        if (open) {
            search = "";
        }
    });
</script>

<Drawer bind:open>
    <DrawerContent class="data-[vaul-drawer-direction=bottom]:h-auto data-[vaul-drawer-direction=bottom]:max-h-[90dvh]">
        <DrawerHeader class="text-right shrink-0">
            <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <div class="flex flex-col gap-3 px-4 pb-4 flex-1 min-h-0">
            <InputGroup>
                <InputGroupAddon>
                    <HugeiconsIcon icon={Search01Icon} size={18} class="text-primary" />
                </InputGroupAddon>
                <InputGroupInput placeholder="جستجوی حرکت ..." bind:value={search} />
            </InputGroup>
            <div class="grid grid-cols-2 gap-2" role="tablist" aria-label="منبع حرکت‌ها">
                <button
                    type="button"
                    role="tab"
                    id="movement-source-mine"
                    aria-selected={source === "mine"}
                    aria-controls="movement-source-panel"
                    onclick={() => changeSource("mine")}
                    class={cn(
                        "rounded-lg border min-h-11 px-3 prose prose-sm font-medium flex items-center justify-center",
                        source === "mine"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground border-border",
                    )}
                >
                    حرکت‌های من
                </button>
                <button
                    type="button"
                    role="tab"
                    id="movement-source-library"
                    aria-selected={source === "library"}
                    aria-controls="movement-source-panel"
                    onclick={() => changeSource("library")}
                    class={cn(
                        "rounded-lg border min-h-11 px-3 prose prose-sm font-medium flex items-center justify-center",
                        source === "library"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground border-border",
                    )}
                >
                    کتابخانه
                </button>
            </div>
            <div
                id="movement-source-panel"
                class="flex flex-col flex-1 min-h-0"
                role="tabpanel"
                aria-labelledby={source === "mine" ? "movement-source-mine" : "movement-source-library"}
            >
                {#if open}
                    <MovementPickerList {search} {selectedMovements} {onpick} {source} />
                {/if}
            </div>
        </div>
        <DrawerFooter class="p-4 border-t border-border flex flex-row items-center justify-between gap-3 shrink-0">
            <Button type="button" class="flex-1" onclick={() => (open = false)} disabled={!selectedCount}>
                <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={2} />
                انتخاب حرکت ها
            </Button>
            <span class="prose prose-sm text-muted-foreground">
                {selectedCount} انتخاب شده
            </span>
        </DrawerFooter>
    </DrawerContent>
</Drawer>
