<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { getLatestPlanUpdate } from "#lib/features/plan/data.remote.ts";
    import { planAssignedNotification } from "../builders.ts";
    import { showNotification } from "../factory.ts";

    const update = getLatestPlanUpdate();

    // `undefined` means no value has arrived yet; `null` means the trainee has no plan.
    let lastPlanId: string | null | undefined = undefined;

    $effect(() => {
        const current = update.current;

        if (current === undefined) return;

        const currentId = current?.id ?? null;

        // The first value is the state the page was loaded with, so it only
        // becomes the baseline. Later values (also after a reconnect) are changes.
        if (lastPlanId === undefined) {
            lastPlanId = currentId;
            return;
        }

        if (currentId === lastPlanId) return;

        lastPlanId = currentId;

        if (!current) return;

        void refreshAll();

        showNotification(planAssignedNotification(current));

        if (typeof navigator !== "undefined") navigator.vibrate?.(60);
    });
</script>
