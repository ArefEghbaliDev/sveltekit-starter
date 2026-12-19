<script>
    import { Button } from "@fitness/ui";
    import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
</script>

<Button type="button" variant="outline" size="icon" class="absolute right-4" aria-label="بازگشت" onclick={() => history.back()}>
    <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
</Button>
