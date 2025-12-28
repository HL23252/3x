import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getRunWithData } from '@/lib/orchestrator/runCouncil';
import { getCollection, COLLECTIONS } from '@/lib/mongodb';

/**
 * GET /api/run/[id] - Get a run with all its data
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    // Get run
    const runs = await getCollection(COLLECTIONS.RUNS);
    const run = await runs.findOne({ _id: new ObjectId(id) });

    if (!run) {
      return NextResponse.json({ error: 'Run not found' }, { status: 404 });
    }

    // Get full run data
    const runData = await getRunWithData(id);

    return NextResponse.json({
      id: runData._id.toString(),
      threadId: runData.threadId.toString(),
      userMessage: runData.userMessage,
      selectedModels: runData.selectedModels,
      judgeMode: runData.judgeMode,
      judgeModelKey: runData.judgeModelKey,
      webSearchEnabled: runData.webSearchEnabled,
      depth: runData.depth,
      status: runData.status,
      currentPhase: runData.currentPhase,
      error: runData.error,
      createdAt: runData.createdAt,
      completedAt: runData.completedAt,
      summarySnapshot: runData.summarySnapshot || null,
      openQuestionsSnapshot: runData.openQuestionsSnapshot || [],
      answers: runData.answers?.map((a) => ({
        modelKey: a.modelKey,
        parsed: a.parsed,
        rawText: a.rawText,
        error: a.error,
        latencyMs: a.latencyMs,
      })),
      critiques: runData.critiques?.map((c) => ({
        modelKey: c.modelKey,
        parsed: c.parsed,
        rawText: c.rawText,
        error: c.error,
      })),
      synthesis: runData.synthesis
        ? {
            judgeModelKey: runData.synthesis.judgeModelKey,
            draft: runData.synthesis.draft?.parsed,
            final: runData.synthesis.final?.parsed,
            verificationTargets: runData.synthesis.verificationTargets,
          }
        : null,
      verification: runData.verification
        ? {
            results: runData.verification.results,
            sources: runData.verification.sources,
          }
        : null,
    });
  } catch (error) {
    console.error('Failed to fetch run:', error);
    return NextResponse.json({ error: 'Failed to fetch run' }, { status: 500 });
  }
}
