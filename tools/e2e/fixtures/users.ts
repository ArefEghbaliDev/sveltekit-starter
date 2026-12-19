export type Role = "coach" | "trainee";

export const location = { province: "تهران", city: "تهران" } as const;

export const credentials = {
    coach: {
        firstName: "علی",
        lastName: "رضایی",
        password: "CoachPass123!",
        gender: "male" as const,
    },
    trainee: {
        firstName: "سارا",
        lastName: "احمدی",
        password: "TraineePass123!",
        gender: "female" as const,
    },
} satisfies Record<Role, { firstName: string; lastName: string; password: string; gender: "male" | "female" }>;

export function fullName(role: Role): string {
    return `${credentials[role].firstName} ${credentials[role].lastName}`;
}
