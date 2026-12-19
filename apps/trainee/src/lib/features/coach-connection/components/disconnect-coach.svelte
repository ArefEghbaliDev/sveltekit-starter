<script lang="ts">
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
    import { cn } from "cn";
    import { getTraineeProfileFn } from "#lib/features/profile/data.remote.ts";
    import { disconnectFromCoachFn, getMyCoachFn, getMyCoachRequest } from "../data.remote.ts";

    type Props = {
        coachName: string;
    };

    let { coachName }: Props = $props();
    let open = $state<boolean>(false);

    async function handleDisconnect() {
        await disconnectFromCoachFn();

        open = false;
        await getTraineeProfileFn().refresh();
        await getMyCoachFn().refresh();
        await getMyCoachRequest().refresh();
    }
</script>

<Drawer bind:open>
    <DrawerTrigger class={cn(buttonVariants({ variant: "destructive" }), "min-h-11 w-full")} aria-label="قطع ارتباط با مربی">
        قطع ارتباط با مربی
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>قطع ارتباط با مربی</DrawerTitle>
            <DrawerDescription>
                مطمئنی می‌خوای ارتباطت رو با {coachName} قطع کنی؟ برنامه فعالت پایان پیدا می‌کنه، می‌تونی به مربی دیگه‌ای وصل بشی و
                تاریخچه برنامه‌هات باقی می‌مونه.
            </DrawerDescription>
        </DrawerHeader>
        <div class="p-4 flex flex-col flex-1">
            <Button type="button" variant="destructive" class="mt-auto w-full" onclick={handleDisconnect}>
                تایید و قطع ارتباط
            </Button>
        </div>
    </DrawerContent>
</Drawer>
