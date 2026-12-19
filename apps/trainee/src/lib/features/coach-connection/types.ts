import { z } from "zod/v4";

export const findCoachByCodeSchema = z.object({
    code: z.string(),
});

export const submitCoachRequestSchema = z.object({
    coachId: z.string(),
});

export const getCoachesByCitySchema = z.object({
    city: z.string().optional(),
});

export const coachCardSchema = z.object({
    id: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    city: z.string(),
    province: z.string(),
    description: z.string().nullable(),
    rank: z.number().nullable(),
});
export type CoachCard = z.infer<typeof coachCardSchema>;

// contact details are only exposed to a trainee who is connected to the coach
export type MyCoach = CoachCard & {
    phoneNumber: string | null;
    telegramUsername: string | null;
    whatsappPhone: string | null;
};

export type MyCoachRequest = {
    id: string;
    coachId: string;
    status: "pending" | "accepted" | "rejected";
    coachName: string | null;
    coachImage: string | null;
    createdAt: Date;
};
