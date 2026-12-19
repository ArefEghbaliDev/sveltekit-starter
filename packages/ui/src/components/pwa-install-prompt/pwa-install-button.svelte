<script lang="ts">
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Download04Icon } from "@hugeicons/core-free-icons";
    import { Button } from "#ui/components/ui/button/index.js";
    import { pwaInstall } from "./state.svelte.ts";
</script>

<Button
    type="button"
    variant="outline"
    size="icon"
    class="shrink-0 [@media(display-mode:standalone)]:hidden"
    aria-label="نصب اپلیکیشن"
    onclick={() => (pwaInstall.open = true)}
>
    <HugeiconsIcon icon={Download04Icon} size={20} />
</Button>
