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
        Field,
        FieldLabel,
        Textarea,
    } from "@fitness/ui";
    import { BanIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import { suspendTraineeFn } from "../data.remote";

    let reason = $state<string>("");
    let open = $state<boolean>(false);

    async function handleSuspend() {
        await suspendTraineeFn({
            reason: reason,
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
                size: "sm",
            }),
        )}
    >
        <HugeiconsIcon icon={BanIcon} size={20} />
        مسدود کردن
    </DrawerTrigger>
    <DrawerContent>
        <DrawerHeader>
            <DrawerTitle>تعلیق ورزشکار</DrawerTitle>
            <DrawerDescription>ورزشکار تعلیق شده نمیتونه از برنامه هاش استفاده کنه</DrawerDescription>
        </DrawerHeader>
        <div class="p-4 flex flex-col flex-1">
            <Field>
                <FieldLabel required={true}>دلیل تعلیق</FieldLabel>
                <Textarea bind:value={reason} placeholder="عدم پرداخت" class="min-h-30" />
            </Field>
            <Button type="button" class="mt-auto w-full" onclick={handleSuspend}>تایید و تعلیق</Button>
        </div>
    </DrawerContent>
</Drawer>
