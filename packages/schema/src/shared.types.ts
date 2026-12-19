import { z } from "zod/v4";

export const paginationRequestSchema = z.object({
    limit: z.number().optional(),
    page: z.number(),
});

export type PaginationRequest = z.infer<typeof paginationRequestSchema>;

export const paginationResponseSchema = z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
    hasNextPage: z.boolean(),
    hasPrevPage: z.boolean(),
});

export type PaginationResponse = z.infer<typeof paginationResponseSchema>;

export type APIResponse<T> = {
    data: T;
    pagination: PaginationResponse;
};
