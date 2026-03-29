import { query } from "./_generated/server";
import { CASE_STATUSES } from "../lib/domain";

export const getDashboard = query({
  args: {},
  handler: async (ctx) => {
    const allCases = await ctx.db.query("cases").withIndex("by_updatedAt").order("desc").collect();
    const recentCases = allCases.slice(0, 6);

    const recentWithPatients = await Promise.all(
      recentCases.map(async (caseRecord) => {
        const patient = await ctx.db.get(caseRecord.patientId);
        return {
          ...caseRecord,
          patientName: patient ? `${patient.firstName} ${patient.lastName}` : "Unknown patient",
        };
      }),
    );

    const statusCounts = CASE_STATUSES.reduce<Record<string, number>>((acc, status) => {
      acc[status] = allCases.filter((caseRecord) => caseRecord.status === status).length;
      return acc;
    }, {});

    const averageReadiness =
      allCases.length === 0
        ? 0
        : Math.round(
            allCases.reduce((sum, caseRecord) => sum + caseRecord.readinessScore, 0) / allCases.length,
          );

    return {
      totals: {
        totalCases: allCases.length,
        activeCases: allCases.filter((caseRecord) => caseRecord.status !== "resolved").length,
        deniedCases: statusCounts.denied ?? 0,
        readyForReview: statusCounts.ready_for_review ?? 0,
        averageReadiness,
      },
      statusCounts,
      recentCases: recentWithPatients,
    };
  },
});
