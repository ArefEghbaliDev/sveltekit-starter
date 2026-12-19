<script lang="ts">
    import "@fitness/theme/app.css";
    import { handlePageTransition } from "@fitness/ui";
    import { onNavigate } from "$app/navigation";
    import type { LayoutProps } from "./$types";

    let { children }: LayoutProps = $props();

    onNavigate((navigation) => handlePageTransition(navigation, { tabs: ["/", "/login"] }));
</script>

{@render children()}
