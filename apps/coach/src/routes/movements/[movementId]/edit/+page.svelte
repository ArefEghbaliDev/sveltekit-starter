<script lang="ts">
    import { page } from "$app/state";
    import { CreateMovementForm } from "#lib/features/movement/index.ts";
    import { getMovementById } from "#lib/features/movement/data.remote.ts";

    const movement = $derived(await getMovementById(page.params.movementId as string));
</script>

<svelte:head>
    <title>ویرایش حرکت | GymLab</title>
</svelte:head>

<CreateMovementForm initial={movement} />
