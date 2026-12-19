<script lang="ts">
    import { goto } from "$app/navigation";
    import {
        Button,
        Drawer,
        DrawerContent,
        DrawerFooter,
        DrawerHeader,
        DrawerTitle,
        Field,
        FieldGroup,
        FieldLabel,
        FieldSet,
        Input,
    } from "@fitness/ui";

    import { profileStore } from "../store.svelte.ts";

    let { open = $bindable(false) }: { open: boolean } = $props();

    let name = $state(profileStore.profile.name);

    // Re-sync when drawer opens
    $effect(() => {
        if (open) {
            name = profileStore.profile.name;
        }
    });

    function save(e: SubmitEvent) {
        e.preventDefault();
        profileStore.update({ name: name.trim() });
        open = false;
        goto("/profile");
    }
</script>

<Drawer bind:open>
    <DrawerContent>
        <DrawerHeader class="text-right">
            <DrawerTitle>ویرایش پروفایل مربی</DrawerTitle>
        </DrawerHeader>
        <form class="px-4 pb-6 flex flex-col gap-4" onsubmit={save}>
            <FieldSet class="flex-1 p-0">
                <FieldGroup>
                    <Field>
                        <FieldLabel required={true}>نام مربی</FieldLabel>
                        <Input type="text" placeholder="نام و نام خانوادگی" bind:value={name} />
                    </Field>
                </FieldGroup>
            </FieldSet>
            <DrawerFooter class="p-0">
                <Button type="submit" class="w-full">ذخیره</Button>
                <Button type="button" variant="outline" class="w-full" onclick={() => (open = false)}>انصراف</Button>
            </DrawerFooter>
        </form>
    </DrawerContent>
</Drawer>
