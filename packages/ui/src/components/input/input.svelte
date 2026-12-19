<script lang="ts">
    import { cn, normalizePersian, type WithElementRef } from "../../../utils.ts";
    import type { HTMLInputAttributes, HTMLInputTypeAttribute } from "svelte/elements";

    type InputType = Exclude<HTMLInputTypeAttribute, "file">;

    type Props = WithElementRef<
        Omit<HTMLInputAttributes, "type"> & ({ type: "file"; files?: FileList } | { type?: InputType; files?: undefined })
    >;

    let {
        ref = $bindable(null),
        value = $bindable(),
        type,
        files = $bindable(),
        class: className,
        "data-slot": dataSlot = "input",
        oninput: onInput,
        onchange: onChange,
        ...restProps
    }: Props = $props();

    type InputEventWithTarget = Event & {
        currentTarget: EventTarget & HTMLInputElement;
        isComposing?: boolean;
    };

    function applyNormalization(event: InputEventWithTarget) {
        if (event.isComposing) return;
        const el = event.currentTarget;
        const next = normalizePersian(el.value);
        if (next === el.value) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        el.value = next;
        value = next;
        if (start !== null && end !== null) el.setSelectionRange(start, end);
    }

    function handleInput(event: InputEventWithTarget) {
        applyNormalization(event);
        onInput?.(event);
    }

    function handleChange(event: InputEventWithTarget) {
        applyNormalization(event);
        onChange?.(event);
    }
</script>

{#if type === "file"}
    <input
        bind:this={ref}
        data-slot={dataSlot}
        class={cn(
            "dark:bg-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 h-12 rounded-md border bg-transparent px-4 py-1 text-base shadow-xs transition-[color,box-shadow] file:h-7 file:text-sm file:font-medium focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            className,
        )}
        type="file"
        bind:files
        bind:value
        oninput={onInput}
        onchange={onChange}
        {...restProps}
    />
{:else}
    <input
        bind:this={ref}
        data-slot={dataSlot}
        class={cn(
            "dark:bg-input focus-visible:border-primary aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 h-12 rounded-md border bg-transparent px-4 py-1 text-base shadow-xs transition-[color,box-shadow] file:h-7 file:text-sm file:font-medium aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            className,
        )}
        {type}
        bind:value
        oninput={handleInput}
        onchange={handleChange}
        {...restProps}
    />
{/if}
