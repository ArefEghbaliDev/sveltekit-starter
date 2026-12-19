<script lang="ts">
    import { page } from "$app/state";
    import { PlanEditor } from "#lib/features/plan/index.ts";

    const planId = page.params.planId as string;
</script>

<svelte:head>
    <title>ویرایش برنامه | GymLab</title>
</svelte:head>

<PlanEditor {planId} />
