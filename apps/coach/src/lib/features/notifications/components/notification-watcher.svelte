<script lang="ts">
    import { getPendingRequestSummary } from "../data.remote.ts";
    import { connectionRequestNotification, planRequestNotification } from "../builders.ts";
    import { showNotification } from "../factory.ts";

    type Counts = { plan: number; connection: number };

    const summary = getPendingRequestSummary();
    let previous: Counts | null = null;

    $effect(() => {
        const current = summary.current;

        if (!current) return;

        const previousCounts = previous;
        previous = { plan: current.planCount, connection: current.connectionCount };

        if (!previousCounts) return;

        const planDelta = current.planCount - previousCounts.plan;
        const connectionDelta = current.connectionCount - previousCounts.connection;

        if (planDelta <= 0 && connectionDelta <= 0) return;

        if (planDelta > 0) showNotification(planRequestNotification(current.latestPlan, planDelta));
        if (connectionDelta > 0) showNotification(connectionRequestNotification(current.latestConnection, connectionDelta));

        if (typeof navigator !== "undefined") navigator.vibrate?.(60);
    });
</script>
