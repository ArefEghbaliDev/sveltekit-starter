import { hashPassword } from "better-auth/crypto";
import { credentials, fullName, location, type Role } from "./users.ts";
import { db } from "./db.ts";

const CODE_ALPHABET = "2346789abcdefghjkmnpqrstuvwxyz";

export function coachCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

export type SeededUser = {
    id: string;
    role: Role;
    phoneNumber: string;
    password: string;
    name: string;
    coachCode: string | null;
};

export type SeedOptions = {
    role: Role;
    phoneNumber: string;
    password?: string;
    name?: string;
    onboarded?: boolean;
    coachId?: string | null;
    suspended?: boolean;
    suspensionReason?: string | null;
};

/** Inserts the better-auth user/account rows plus the coach or trainee row. */
export async function seedUser(options: SeedOptions): Promise<SeededUser> {
    const { role, phoneNumber } = options;
    const password = options.password ?? credentials[role].password;
    const name = options.name ?? fullName(role);
    const id = crypto.randomUUID();
    const client = db();

    await client.query(
        `insert into "user" (id, name, email, email_verified, phone_number, phone_number_verified)
         values ($1, $2, $3, true, $4, true)`,
        [id, name, `${phoneNumber}@user.invalid`, phoneNumber],
    );

    await client.query(
        `insert into account (id, account_id, provider_id, user_id, password, updated_at)
         values ($1, $2, 'credential', $3, $4, now())`,
        [crypto.randomUUID(), id, id, await hashPassword(password)],
    );

    let code: string | null = null;

    if (role === "coach") {
        code = coachCode();
        await client.query(
            `insert into coach (id, code, province, city, is_onboarded)
             values ($1, $2, $3, $4, $5)`,
            [id, code, location.province, location.city, options.onboarded ?? true],
        );
    } else {
        await client.query(
            `insert into trainee (id, coach_id, gender, province, city, is_onboarded, is_suspended, suspension_reason)
             values ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                id,
                options.coachId ?? null,
                credentials.trainee.gender,
                location.province,
                location.city,
                options.onboarded ?? true,
                options.suspended ?? false,
                options.suspensionReason ?? null,
            ],
        );
    }

    return { id, role, phoneNumber, password, name, coachCode: code };
}
