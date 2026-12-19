<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import {
        Button,
        buttonVariants,
        Drawer,
        DrawerContent,
        DrawerDescription,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
    } from "@fitness/ui";
    import { UserRemove01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import { removeTraineeFn } from "../data.remote";

    let open = $state<boolean>(false);

    async function handleRemove() {
        await removeTraineeFn({
            traineeId: page.params.traineeId as string,
        });

        open = false;
        await goto("/trainees");
    }
</script>

<Drawer bind:open>
    <DrawerTrigger
        class={cn(
            buttonVariants({
                variant: "destructive",
                size: "sm",
            }),
        )}
        aria-label="قطع ارتباط با ورزشکار"
    >
        <HugeiconsIcon icon={UserRemove01Icon} size={20} />
        قطع همکاری
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>قطع ارتباط با ورزشکار</DrawerTitle>
            <DrawerDescription>
                ورزشکار از لیست تو حذف می‌شود و برنامه فعال او پایان می‌یابد. تاریخچه برنامه‌ها باقی می‌ماند و ورزشکار می‌تواند به
                مربی دیگری وصل شود.
            </DrawerDescription>
        </DrawerHeader>
        <div class="p-4 flex flex-col flex-1">
            <Button type="button" variant="destructive" class="mt-auto w-full" onclick={handleRemove}>تایید و قطع ارتباط</Button>
        </div>
    </DrawerContent>
</Drawer>
