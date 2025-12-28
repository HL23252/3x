import { ObjectId } from 'mongodb';
import { getCollection, COLLECTIONS } from '../mongodb.js';
import { runPhaseA, runPhaseB, runPhaseC, runPhaseD, runPhaseE } from './phases.js';
import { selectJudge } from './judge.js';

/**
 * Main council orchestrator - runs the full AI council workflow
 * 
 * @param {Object} params
 * @param {string} params.threadId - Thread ID
 * @param {string} params.userId - User ID
 * @param {string} params.userMessage - The user's question
 * @param {string[]} params.selectedModels - Array of model keys to use
 * @param {string} params.judgeMode - 'auto' | 'fixed' | 'user'
 * @param {string} params.judgeModelKey - Model key for judge (if fixed/user mode)
 * @param {boolean} params.webSearchEnabled - Whether to run verification
 * @param {string} params.depth - 'fast' | 'thorough'
 * @param {AbortSignal} params.abortSignal - Optional abort signal for cancellation
 * @param {Function} params.onProgress - Callback for progress updates
 * @param {string} params.existingRunId - Optional existing run ID (to avoid creating duplicate)
 */
export async function runCouncil({
  threadId,
  userId,
  userMessage,
  selectedModels,
  judgeMode = 'auto',
  judgeModelKey = null,
  webSearchEnabled = false,
  depth = 'fast',
  abortSignal = null,
  onProgress,
  existingRunId = null,
}) {
  const runs = await getCollection(COLLECTIONS.RUNS);
  const threadState = await getCollection(COLLECTIONS.THREAD_STATE);

  // Helper to check if cancelled
  const checkCancelled = () => {
    if (abortSignal?.aborted) {
      throw new Error('Run cancelled');
    }
  };

  let runId;
  
  // Use existing run or create new one
  if (existingRunId) {
    runId = new ObjectId(existingRunId);
    await runs.updateOne(
      { _id: runId },
      { $set: { status: 'running', currentPhase: 'A', startedAt: new Date() } }
    );
  } else {
    // Create run document
    const run = {
      threadId: new ObjectId(threadId),
      userId: userId,
      userMessage,
      selectedModels,
      judgeMode,
      judgeModelKey,
      webSearchEnabled,
      depth,
      status: 'running',
      currentPhase: 'A',
      createdAt: new Date(),
    };
    const result = await runs.insertOne(run);
    runId = result.insertedId;
  }

  // Helper to emit progress
  const emit = (phase, status, data = {}) => {
    if (onProgress) {
      onProgress({ phase, status, runId: runId.toString(), ...data });
    }
  };

  try {
    // Load thread state (living summary)
    const state = await threadState.findOne({ threadId: new ObjectId(threadId) });
    const livingSummary = state?.livingSummary || null;
    const openQuestions = state?.openQuestions || [];

    // Check for cancellation before starting
    checkCancelled();

    // Phase A: Independent Answers
    emit('A', 'started');
    await runs.updateOne({ _id: runId }, { $set: { currentPhase: 'A' } });
    
    const answers = await runPhaseA({
      runId,
      threadId,
      userMessage,
      selectedModels,
      livingSummary,
      openQuestions,
      onModelAnswer: (modelKey, answer) => {
        checkCancelled();
        emit('A', 'model_complete', { modelKey, answer });
      },
      onModelChunk: (modelKey, chunk, fullText) => {
        checkCancelled();
        emit('A', 'chunk', { modelKey, chunk, fullText });
      },
    });
    emit('A', 'completed', { answers });

    // Check for cancellation between phases
    checkCancelled();

    // Phase B: Cross-Review
    emit('B', 'started');
    await runs.updateOne({ _id: runId }, { $set: { currentPhase: 'B' } });
    
    const critiques = await runPhaseB({
      runId,
      threadId,
      userMessage,
      answers,
      selectedModels,
      onModelCritique: (modelKey, critique) => {
        checkCancelled();
        emit('B', 'model_complete', { modelKey, critique });
      },
    });
    emit('B', 'completed', { critiques });

    // Check for cancellation
    checkCancelled();

    // Select Judge (if auto mode)
    let finalJudgeKey = judgeModelKey;
    if (judgeMode === 'auto') {
      finalJudgeKey = selectJudge(selectedModels, critiques);
      await runs.updateOne({ _id: runId }, { $set: { judgeModelKey: finalJudgeKey } });
    }
    emit('judge', 'selected', { judgeModelKey: finalJudgeKey });

    // Check for cancellation
    checkCancelled();

    // Phase C: Judge Synthesis (draft)
    emit('C', 'started');
    await runs.updateOne({ _id: runId }, { $set: { currentPhase: 'C' } });
    
    const draftSynthesis = await runPhaseC({
      runId,
      threadId,
      userMessage,
      answers,
      critiques,
      judgeModelKey: finalJudgeKey,
      livingSummary,
      onChunk: (chunk, fullText) => {
        emit('C', 'chunk', { chunk, fullText });
      },
    });
    emit('C', 'completed', { synthesis: draftSynthesis });

    // Phase D: Verification (if enabled)
    let verificationResults = null;
    if (webSearchEnabled && draftSynthesis.verificationTargets?.length > 0) {
      emit('D', 'started');
      await runs.updateOne({ _id: runId }, { $set: { currentPhase: 'D' } });
      
      verificationResults = await runPhaseD({
        runId,
        threadId,
        verificationTargets: draftSynthesis.verificationTargets,
        judgeModelKey: finalJudgeKey,
      });
      emit('D', 'completed', { verification: verificationResults });
    } else {
      emit('D', 'skipped');
    }

    // Phase E: Final Synthesis + Update Living Summary
    emit('E', 'started');
    await runs.updateOne({ _id: runId }, { $set: { currentPhase: 'E' } });
    
    const { finalSynthesis, newState } = await runPhaseE({
      runId,
      threadId,
      userMessage,
      answers,
      critiques,
      draftSynthesis,
      verificationResults,
      judgeModelKey: finalJudgeKey,
      previousState: state,
      onChunk: (chunk, fullText) => {
        emit('E', 'chunk', { chunk, fullText });
      },
    });

    // Update thread state with new living summary
    await threadState.updateOne(
      { threadId: new ObjectId(threadId) },
      {
        $set: {
          ...newState,
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
        $setOnInsert: {
          threadId: new ObjectId(threadId),
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    emit('E', 'completed', { synthesis: finalSynthesis, state: newState });

    // Mark run as completed and save summary snapshot
    await runs.updateOne(
      { _id: runId },
      {
        $set: {
          status: 'completed',
          currentPhase: null,
          completedAt: new Date(),
          // Save a snapshot of the living summary at this point in time
          summarySnapshot: newState.livingSummary || null,
          openQuestionsSnapshot: newState.openQuestions || [],
        },
      }
    );

    emit('complete', 'success', { runId: runId.toString() });

    return {
      runId: runId.toString(),
      answers,
      critiques,
      synthesis: finalSynthesis,
      verification: verificationResults,
      state: newState,
    };
  } catch (error) {
    console.error('Council run failed:', error);

    // Mark run as failed
    await runs.updateOne(
      { _id: runId },
      {
        $set: {
          status: 'failed',
          error: error.message,
          failedAt: new Date(),
        },
      }
    );

    emit('error', 'failed', { error: error.message });
    throw error;
  }
}

/**
 * Get a run by ID with all related data
 */
export async function getRunWithData(runId) {
  const runs = await getCollection(COLLECTIONS.RUNS);
  const answers = await getCollection(COLLECTIONS.MODEL_ANSWERS);
  const critiques = await getCollection(COLLECTIONS.MODEL_CRITIQUES);
  const synthesis = await getCollection(COLLECTIONS.RUN_SYNTHESIS);
  const verification = await getCollection(COLLECTIONS.RUN_VERIFICATION);

  const run = await runs.findOne({ _id: new ObjectId(runId) });
  if (!run) return null;

  const [runAnswers, runCritiques, runSynthesis, runVerification] = await Promise.all([
    answers.find({ runId: new ObjectId(runId) }).toArray(),
    critiques.find({ runId: new ObjectId(runId) }).toArray(),
    synthesis.findOne({ runId: new ObjectId(runId) }),
    verification.findOne({ runId: new ObjectId(runId) }),
  ]);

  return {
    ...run,
    answers: runAnswers,
    critiques: runCritiques,
    synthesis: runSynthesis,
    verification: runVerification,
  };
}

