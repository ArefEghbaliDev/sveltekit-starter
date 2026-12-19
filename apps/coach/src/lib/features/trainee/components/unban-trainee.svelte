<script lang="ts">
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
    import { BanIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import { unbanTraineeFn } from "../data.remote";

    type Props = {
        name: string;
    };

    let { name }: Props = $props();
    let open = $state<boolean>(false);

    async function handleUnBan() {
        await unbanTraineeFn({
            traineeId: page.params.traineeId as string,
        });

        open = false;
    }
</script>

<Drawer bind:open>
    <DrawerTrigger
        class={cn(
            buttonVariants({
                variant: "destructive",
            }),
        )}
    >
        <HugeiconsIcon icon={BanIcon} size={20} />
        رفع مسدودیت
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>رفع محدودیت ورزشکار</DrawerTitle>
            <DrawerDescription>مطمئنی میخوای {name} رو از حالت تعلیق دربیاری؟</DrawerDescription>
        </DrawerHeader>
        <div class="p-4 flex flex-col flex-1">
            <Button type="button" class="mt-auto w-full" onclick={handleUnBan}>رفع ممنوعیت</Button>
        </div>
    </DrawerContent>
</Drawer>
