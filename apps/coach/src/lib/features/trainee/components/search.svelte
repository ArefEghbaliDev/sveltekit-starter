<script lang="ts">
    import { InputGroup, InputGroupAddon, InputGroupInput } from "@fitness/ui";
    import { Search01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";

    let { value = $bindable("") }: { value?: string } = $props();
</script>

<InputGroup>
    <InputGroupAddon>
        <HugeiconsIcon icon={Search01Icon} size={20} class="text-primary" />
    </InputGroupAddon>
    <InputGroupInput
        type="text"
        placeholder="جستجوی ورزشکارها"
        bind:value
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
    />
</InputGroup>
