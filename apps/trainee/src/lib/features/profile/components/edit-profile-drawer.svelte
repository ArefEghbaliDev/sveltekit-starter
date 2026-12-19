<script lang="ts">
    import {
        Button,
        Drawer,
        DrawerContent,
        DrawerDescription,
        DrawerFooter,
        DrawerHeader,
        DrawerTitle,
        Field,
        FieldError,
        FieldGroup,
        FieldSet,
        FieldLabel,
        Input,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        InputGroupText,
    } from "@fitness/ui";

    import { updateTraineeProfile } from "../data.remote.ts";
    import { traineeProfileUpdateSchema, type TraineeProfile } from "../types.ts";

    let { open = $bindable(false), profile }: { open?: boolean; profile: TraineeProfile } = $props();

    const profileForm = updateTraineeProfile.for("trainee-profile").preflight(traineeProfileUpdateSchema);

    let submitError = $state<string | null>(null);

    // Re-sync the form with the latest profile values each time the drawer opens
    $effect(() => {
        if (!open) return;

        profileForm.fields.name.set(profile.name);
        profileForm.fields.height.set(profile.height?.toString() ?? "");
        profileForm.fields.weight.set(profile.weight?.toString() ?? "");
    });
</script>

<Drawer bind:open>
    <DrawerContent>
        <DrawerHeader class="text-right">
            <DrawerTitle>ویرایش پروفایل</DrawerTitle>
            <DrawerDescription>
                نام و اندازه‌های بدنت را به‌روز کن؛ مربی از همین اعداد برای نوشتن برنامه استفاده می‌کند.
            </DrawerDescription>
        </DrawerHeader>
        <form
            class="px-4 pb-6 flex flex-col gap-4"
            {...profileForm.enhance(async (form) => {
                submitError = null;

                try {
                    const ok = await form.submit();

                    if (ok) open = false;
                } catch {
                    submitError = "ذخیره تغییرات ناموفق بود، دوباره تلاش کن";
                }
            })}
        >
            <FieldSet class="p-0">
                <FieldGroup>
                    <Field data-invalid={!!profileForm.fields.name.issues()}>
                        <FieldLabel for="profile-name" required={true}>نام</FieldLabel>
                        <Input
                            {...profileForm.fields.name.as("text")}
                            id="profile-name"
                            autocomplete="name"
                            placeholder="نام و نام خانوادگی"
                        />
                        <FieldError errors={profileForm.fields.name.issues()} />
                    </Field>
                    <Field data-invalid={!!profileForm.fields.height.issues()}>
                        <FieldLabel for="profile-height" required={true}>قد</FieldLabel>
                        <InputGroup>
                            <InputGroupAddon>
                                <InputGroupText>سانتی‌متر</InputGroupText>
                            </InputGroupAddon>
                            <InputGroupInput
                                {...profileForm.fields.height.as("text")}
                                id="profile-height"
                                inputmode="decimal"
                                dir="ltr"
                                placeholder="175"
                            />
                        </InputGroup>
                        <FieldError errors={profileForm.fields.height.issues()} />
                    </Field>
                    <Field data-invalid={!!profileForm.fields.weight.issues()}>
                        <FieldLabel for="profile-weight" required={true}>وزن</FieldLabel>
                        <InputGroup>
                            <InputGroupAddon>
                                <InputGroupText>کیلوگرم</InputGroupText>
                            </InputGroupAddon>
                            <InputGroupInput
                                {...profileForm.fields.weight.as("text")}
                                id="profile-weight"
                                inputmode="decimal"
                                dir="ltr"
                                placeholder="72"
                            />
                        </InputGroup>
                        <FieldError errors={profileForm.fields.weight.issues()} />
                    </Field>
                </FieldGroup>
            </FieldSet>
            {#if submitError}
                <p class="prose prose-sm text-destructive" role="alert">{submitError}</p>
            {/if}
            <DrawerFooter class="p-0">
                <Button type="submit" class="w-full min-h-11" disabled={!!profileForm.pending}>
                    {profileForm.pending ? "در حال ذخیره…" : "ذخیره"}
                </Button>
                <Button type="button" variant="outline" class="w-full min-h-11" onclick={() => (open = false)}>انصراف</Button>
            </DrawerFooter>
        </form>
    </DrawerContent>
</Drawer>
