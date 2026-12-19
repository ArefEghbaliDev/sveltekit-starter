import { defineRelations } from "drizzle-orm";
import * as schema from "./schema.ts";
import * as authSchema from "./auth-schema.ts";

export const relations = defineRelations({ ...schema, ...authSchema }, (r) => ({
    user: {
        sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
        accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    },
    session: {
        user: r.one.user({ from: r.session.userId, to: r.user.id }),
    },
    account: {
        user: r.one.user({ from: r.account.userId, to: r.user.id }),
    },
    coach: {
        user: r.one.user({ from: r.coach.id, to: r.user.id }),
        movements: r.many.movement({ from: r.coach.id, to: r.movement.coachId }),
        videos: r.many.video({ from: r.coach.id, to: r.video.coachId }),
        trainees: r.many.trainee({ from: r.coach.id, to: r.trainee.coachId }),
        coachTraineeRequests: r.many.coachTraineeRequest({
            from: r.coach.id,
            to: r.coachTraineeRequest.coachId,
        }),
        planRequests: r.many.planRequest({ from: r.coach.id, to: r.planRequest.coachId }),
        plans: r.many.plan({ from: r.coach.id, to: r.plan.coachId }),
        subscriptions: r.many.coachSubscription({
            from: r.coach.id,
            to: r.coachSubscription.coachId,
        }),
    },
    coachSubscription: {
        coach: r.one.coach({ from: r.coachSubscription.coachId, to: r.coach.id }),
        plan: r.one.subscriptionPlan({
            from: r.coachSubscription.planId,
            to: r.subscriptionPlan.id,
        }),
    },
    subscriptionPlan: {
        subscriptions: r.many.coachSubscription({
            from: r.subscriptionPlan.id,
            to: r.coachSubscription.planId,
        }),
    },
    trainee: {
        user: r.one.user({ from: r.trainee.id, to: r.user.id }),
        coach: r.one.coach({ from: r.trainee.coachId, to: r.coach.id }),
        coachTraineeRequests: r.many.coachTraineeRequest({
            from: r.trainee.id,
            to: r.coachTraineeRequest.traineeId,
        }),
        planRequests: r.many.planRequest({ from: r.trainee.id, to: r.planRequest.traineeId }),
        plans: r.many.plan({ from: r.trainee.id, to: r.plan.traineeId }),
    },
    coachTraineeRequest: {
        coach: r.one.coach({
            from: r.coachTraineeRequest.coachId,
            to: r.coach.id,
        }),
        trainee: r.one.trainee({
            from: r.coachTraineeRequest.traineeId,
            to: r.trainee.id,
        }),
    },
    planRequest: {
        coach: r.one.coach({ from: r.planRequest.coachId, to: r.coach.id }),
        trainee: r.one.trainee({ from: r.planRequest.traineeId, to: r.trainee.id }),
        plans: r.many.plan({ from: r.planRequest.id, to: r.plan.requestId }),
    },
    plan: {
        coach: r.one.coach({ from: r.plan.coachId, to: r.coach.id }),
        trainee: r.one.trainee({ from: r.plan.traineeId, to: r.trainee.id }),
        request: r.one.planRequest({ from: r.plan.requestId, to: r.planRequest.id }),
        sessions: r.many.planSession({ from: r.plan.id, to: r.planSession.planId }),
        meals: r.many.planMeal({ from: r.plan.id, to: r.planMeal.planId }),
    },
    planSession: {
        plan: r.one.plan({ from: r.planSession.planId, to: r.plan.id }),
        movements: r.many.planMovement({
            from: r.planSession.id,
            to: r.planMovement.sessionId,
        }),
    },
    planMovement: {
        session: r.one.planSession({ from: r.planMovement.sessionId, to: r.planSession.id }),
        exercise: r.one.movement({ from: r.planMovement.movementId, to: r.movement.id }),
    },
    planMeal: {
        plan: r.one.plan({ from: r.planMeal.planId, to: r.plan.id }),
    },
    movement: {
        coach: r.one.coach({ from: r.movement.coachId, to: r.coach.id }),
        publicMovement: r.one.publicMovement({
            from: r.movement.publicMovementId,
            to: r.publicMovement.id,
        }),
        planMovements: r.many.planMovement({
            from: r.movement.id,
            to: r.planMovement.movementId,
        }),
        movementCategories: r.many.movementCategory({
            from: r.movement.id,
            to: r.movementCategory.movementId,
        }),
        videos: r.many.video({ from: r.movement.id, to: r.video.movementId }),
    },
    publicMovement: {
        video: r.one.publicVideo({
            from: r.publicMovement.publicVideoId,
            to: r.publicVideo.id,
        }),
        category: r.one.category({
            from: r.publicMovement.categoryId,
            to: r.category.id,
        }),
        movements: r.many.movement({
            from: r.publicMovement.id,
            to: r.movement.publicMovementId,
        }),
    },
    video: {
        coach: r.one.coach({ from: r.video.coachId, to: r.coach.id }),
        movement: r.one.movement({ from: r.video.movementId, to: r.movement.id }),
    },
    category: {
        movementCategories: r.many.movementCategory({
            from: r.category.id,
            to: r.movementCategory.categoryId,
        }),
    },
    movementCategory: {
        movement: r.one.movement({ from: r.movementCategory.movementId, to: r.movement.id }),
        category: r.one.category({ from: r.movementCategory.categoryId, to: r.category.id }),
    },
}));
