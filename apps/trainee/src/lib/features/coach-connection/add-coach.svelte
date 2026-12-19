<script lang="ts">
    import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@fitness/ui";
    import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fitness/ui";
    import { getMyCoachRequest } from "#lib/features/coach-connection/data.remote.ts";
    import { CoachSearch } from "./components/coach-search.svelte";
    import { CoachList } from "./components/coach-list.svelte";

    type Props = { city: string; open?: boolean };
    let { city, open = $bindable(false) }: Props = $props();

    const myRequestP = getMyCoachRequest();
    const myRequest = $derived(myRequestP.current ?? null);

    let activeTab: "code" | "city" = $state("code");

    async function onCoachSearchSuccess() {
        open = false;
        await myRequestP.refresh();
    }
</script>

<Drawer bind:open>
    <DrawerContent class="min-h-[90dvh]">
        <DrawerHeader>
            <DrawerTitle>اتصال به مربی</DrawerTitle>
            <DrawerDescription>کد مربی را وارد کنید یا مربیان شهر خود را پیدا کنید</DrawerDescription>
        </DrawerHeader>
        <div class="p-4 flex flex-col gap-4 flex-1">
            {#if myRequest}
                <div class="rounded-lg bg-card border border-border p-3 flex items-center gap-3 shadow-2xs">
                    <div class="flex flex-col min-w-0 flex-1">
                        <p class="prose prose-sm text-muted-foreground">وضعیت درخواست</p>
                        <p class="prose text-foreground font-medium">
                            {#if myRequest.status === "accepted"}
                                وصل شده به {myRequest.coachName}
                            {:else if myRequest.status === "pending"}
                                در انتظار تایید توسط {myRequest.coachName}
                            {:else}
                                درخواست توسط {myRequest.coachName} رد شد
                            {/if}
                        </p>
                    </div>
                </div>
            {/if}
            {#if myRequest?.status !== "accepted"}
                <Tabs bind:value={activeTab}>
                    <TabsList class="w-full" variant="line">
                        <TabsTrigger value="code">کد مربی</TabsTrigger>
                        <TabsTrigger value="city">مربیان شهر {city}</TabsTrigger>
                    </TabsList>
                    <TabsContent value="code" class="flex-1 flex flex-col gap-4">
                        <CoachSearch onSuccess={onCoachSearchSuccess} />
                    </TabsContent>
                    <TabsContent value="city" class="flex-1 flex flex-col gap-4">
                        <CoachList {city} onSuccess={onCoachSearchSuccess} />
                    </TabsContent>
                </Tabs>
            {/if}
        </div>
    </DrawerContent>
</Drawer>
