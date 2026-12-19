import { coachSeed } from "./mock";
import type { CoachUpdate } from "@fitness/schema";

class ProfileStore {
    profile = $state(coachSeed);

    update(input: CoachUpdate) {
        this.profile.name = input.name ?? this.profile.name;
    }
}

export const profileStore = new ProfileStore();
