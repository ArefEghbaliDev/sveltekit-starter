<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import { getAccountStatus } from "../data.remote.ts";

    const status = getAccountStatus();

    // `undefined` means no value has arrived yet; the first value is the
    // state the page was loaded with, so it only becomes the baseline.
    let lastSuspended: boolean | undefined = undefined;

    $effect(() => {
        const current = status.current;

        if (current === undefined) return;

        if (lastSuspended === undefined) {
            lastSuspended = current.isSuspended;
            return;
        }

        if (current.isSuspended === lastSuspended) return;

        lastSuspended = current.isSuspended;

        if (current.isSuspended) {
            void goto("/ban", { replaceState: true });
        } else if (page.url.pathname === "/ban") {
            void goto("/", { replaceState: true });
        }
    });
</script>
