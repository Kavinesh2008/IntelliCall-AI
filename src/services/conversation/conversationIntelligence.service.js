import { CALL_STATUS, RECORDING_STATUS } from '../../constants/call.js';
import { ANALYSIS_STATUS } from '../../constants/conversation.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ROLES } from '../../constants/roles.js';
import { aiProvider as defaultAiProvider } from '../../integrations/ai/AiProvider.js';
import { Call } from '../../models/Call.model.js';
import { CallAnalysis } from '../../models/CallAnalysis.model.js';
import { CallRecording } from '../../models/CallRecording.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { ensureCallAccess } from '../call.service.js';

const MAX_RETRIES = 3;

export const queueCallAnalysis = async ({
  actor,
  callId,
  transcriptOverride = null,
  aiAdapter = defaultAiProvider,
}) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (call.status !== CALL_STATUS.COMPLETED) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Conversation analysis can only be requested for COMPLETED calls'
    );
  }

  if (!aiAdapter.isConfigured()) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'AI conversation intelligence is not configured (missing AI_PROVIDER / AI_API_KEY)'
    );
  }

  if (!transcriptOverride) {
    const recording = await CallRecording.findOne({ callId: call._id });
    if (!recording || recording.status !== RECORDING_STATUS.AVAILABLE) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Call recording is not available yet for transcription'
      );
    }
  }

  let analysis = await CallAnalysis.findOne({ callId: call._id });
  if (analysis && analysis.status === ANALYSIS_STATUS.COMPLETED) {
    return { analysis, alreadyCompleted: true };
  }

  if (!analysis) {
    analysis = await CallAnalysis.create({
      organizationId: call.organizationId,
      branchId: call.branchId,
      callId: call._id,
      customerId: call.customerId,
      leadId: call.leadId,
      status: ANALYSIS_STATUS.PENDING,
      provider: aiAdapter.name,
      isSimulatedSource: call.isSimulated,
      requestedBy: actor._id,
    });
  } else {
    analysis.status = ANALYSIS_STATUS.PENDING;
    analysis.lastError = null;
    await analysis.save();
  }

  return { analysis, alreadyCompleted: false };
};

export const processCallAnalysisJob = async ({
  analysisId,
  transcriptOverride = null,
  aiAdapter = defaultAiProvider,
}) => {
  const analysis = await CallAnalysis.findById(analysisId);
  if (!analysis) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call analysis job not found');
  }

  if (analysis.retryCount >= MAX_RETRIES) {
    analysis.status = ANALYSIS_STATUS.FAILED;
    analysis.lastError = analysis.lastError || 'Maximum retry attempts exceeded';
    await analysis.save();
    return analysis;
  }

  analysis.status = ANALYSIS_STATUS.PROCESSING;
  await analysis.save();

  try {
    if (!aiAdapter.isConfigured()) {
      throw new Error('AI provider is not configured');
    }

    let transcript = transcriptOverride || analysis.transcript;
    if (!transcript) {
      const recording = await CallRecording.findOne({
        callId: analysis.callId,
      }).select('+storageRef');
      if (!recording || recording.status !== RECORDING_STATUS.AVAILABLE) {
        throw new Error('Call recording is unavailable for transcription');
      }
      const trResult = await aiAdapter.transcribeAudio({
        storageRef: recording.storageRef,
        transcriptOverride,
      });
      transcript = trResult.transcript;
    }

    const insights = await aiAdapter.analyzeTranscript({ transcript });

    analysis.transcript = transcript;
    analysis.summary = insights.summary || null;
    analysis.sentiment = insights.sentiment || null;
    analysis.intent = insights.intent || null;
    analysis.objections = Array.isArray(insights.objections)
      ? insights.objections
      : [];
    analysis.requirements = Array.isArray(insights.requirements)
      ? insights.requirements
      : [];
    analysis.promisedActions = Array.isArray(insights.promisedActions)
      ? insights.promisedActions
      : [];
    analysis.suggestedOutcome = insights.suggestedOutcome || null;
    analysis.recommendedNextAction = insights.recommendedNextAction || null;
    analysis.extractedCallbackDate = insights.extractedCallbackDate
      ? new Date(insights.extractedCallbackDate)
      : null;
    analysis.qualityScore =
      typeof insights.qualityScore === 'number' ? insights.qualityScore : null;
    analysis.status = ANALYSIS_STATUS.COMPLETED;
    analysis.lastError = null;
    analysis.completedAt = new Date();
    await analysis.save();

    return analysis;
  } catch (error) {
    analysis.retryCount += 1;
    analysis.status = ANALYSIS_STATUS.FAILED;
    analysis.lastError = error.message;
    await analysis.save();
    return analysis;
  }
};

export const getCallAnalysisByCallId = async ({ actor, callId }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  const analysis = await CallAnalysis.findOne({ callId: call._id });
  if (!analysis) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'No conversation analysis exists for this call'
    );
  }
  return analysis;
};

export const listCallAnalyses = async ({ actor, query }) => {
  if (actor.role === ROLES.EMPLOYEE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Employees do not have permission to view conversation analyses'
    );
  }
  const { page, limit, skip } = parsePagination(query);
  const filter = { organizationId: actor.organizationId };

  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an authorized branch'
      );
    }
    filter.branchId = actor.branchId;
  } else if (query.branchId) {
    filter.branchId = query.branchId;
  }

  if (actor.role === ROLES.TELECALLER) {
    const ownCallIds = await Call.find({
      organizationId: actor.organizationId,
      callerId: actor._id,
    }).distinct('_id');
    filter.callId = { $in: ownCallIds };
  }

  if (query.status) filter.status = query.status;
  if (query.sentiment) filter.sentiment = query.sentiment;
  if (query.customerId) filter.customerId = query.customerId;

  const [analyses, total] = await Promise.all([
    CallAnalysis.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    CallAnalysis.countDocuments(filter),
  ]);

  return {
    analyses,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};
