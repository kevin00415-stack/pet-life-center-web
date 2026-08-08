const RECORD_VERSION = 'guardian-motion-calibration-record-v0'

export const REPEATABILITY_CLASSES = Object.freeze([
  'PIPELINE_REPEATABILITY',
  'SAME_CLIP_RESAMPLING',
  'SAME_SESSION_REPEATABILITY',
  'CROSS_SESSION_NATURAL_VARIATION',
  'CAPTURE_CONDITION_SENSITIVITY',
  'POPULATION_REFERENCE_RESEARCH',
])

export const DATASET_SOURCE_CLASSES = Object.freeze([
  'SYNTHETIC',
  'PUBLIC_RESEARCH_MEDIA',
  'AUTHORIZED_REAL_DEVICE',
  'USER_PRODUCTION_DATA',
])

const SAME_PET_CLASSES = new Set(REPEATABILITY_CLASSES.filter((value) => value !== 'POPULATION_REFERENCE_RESEARCH'))
const FORBIDDEN = ['supplement', 'fishoil', 'collagen', 'brand', 'medication', 'treatment', 'expectedoutcome', 'beforetreatment', 'aftertreatment', 'product', 'healthscore', 'mobilityscore', 'painscore', 'improved', 'declined']
const PROVIDER_KEYS = ['detector', 'poseProvider', 'model', 'adapter', 'skeleton', 'geometry', 'temporal']
const CAPTURE_KEYS = ['viewpoint', 'cameraDistance', 'lighting', 'cameraMotion', 'surface', 'paceContext', 'occlusion', 'frameTiming', 'clipDuration', 'activityState', 'leash', 'ownerInteraction', 'device', 'visibility']

class CalibrationError extends Error {
  constructor(reasonCode, path = '$') {
    super(`${reasonCode}: ${path}`)
    this.reasonCode = reasonCode
    this.path = path
  }
}

function normalize(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '')
}

function scanFirewall(value, path = '$') {
  if (typeof value === 'string') {
    if (DATASET_SOURCE_CLASSES.includes(value)) return
    const normalized = normalize(value)
    if (FORBIDDEN.some((token) => normalized.includes(token))) throw new CalibrationError('PRODUCT_CONTEXT_FORBIDDEN', path)
    return
  }
  if (Array.isArray(value)) return value.forEach((entry, index) => scanFirewall(entry, `${path}[${index}]`))
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN.some((token) => normalize(key).includes(token))) throw new CalibrationError('PRODUCT_CONTEXT_FORBIDDEN', `${path}.${key}`)
    scanFirewall(child, `${path}.${key}`)
  }
}

function finite(values) {
  return values.filter((value) => Number.isFinite(value))
}

function quantile(sorted, probability) {
  if (sorted.length === 0) return null
  if (sorted.length === 1) return sorted[0]
  const position = (sorted.length - 1) * probability
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const weight = position - lower
  return sorted[lower] * (1 - weight) + sorted[upper] * weight
}

export function summarizeDistribution(input) {
  const values = finite(input).slice().sort((a, b) => a - b)
  if (values.length === 0) {
    return { count: 0, median: null, mean: null, standardDeviation: null, mad: null, minimum: null, maximum: null, quantiles: { q05: null, q25: null, q50: null, q75: null, q95: null } }
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const median = quantile(values, 0.5)
  const deviations = values.map((value) => Math.abs(value - median)).sort((a, b) => a - b)
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
  return {
    count: values.length,
    median,
    mean,
    standardDeviation: Math.sqrt(variance),
    mad: quantile(deviations, 0.5),
    minimum: values[0],
    maximum: values.at(-1),
    quantiles: { q05: quantile(values, 0.05), q25: quantile(values, 0.25), q50: median, q75: quantile(values, 0.75), q95: quantile(values, 0.95) },
  }
}

export function canonicalize(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new CalibrationError('NON_FINITE_NUMBER')
    return Object.is(value, -0) ? 0 : value
  }
  if (Array.isArray(value)) return value.map(canonicalize)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]))
}

function assertObject(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CalibrationError('CALIBRATION_SCHEMA_INVALID', path)
}

function validateProviderParity(runs) {
  const first = runs[0].providerProvenance
  for (const run of runs.slice(1)) {
    for (const key of PROVIDER_KEYS) {
      if (run.providerProvenance[key] !== first[key]) throw new CalibrationError('ESTIMATOR_POLICY_MISMATCH', `providerProvenance.${key}`)
    }
  }
}

function validateIdentity(request) {
  if (!SAME_PET_CLASSES.has(request.repeatabilityClass)) return
  if (request.petIdentityRef.status !== 'CONFIRMED') throw new CalibrationError('PET_IDENTITY_NOT_CONFIRMED', 'petIdentityRef.status')
  if (request.runs.some((run) => run.petRef !== request.petIdentityRef.petRef)) throw new CalibrationError('PET_IDENTITY_NOT_CONFIRMED', 'runs.petRef')
}

function validateRequest(request) {
  scanFirewall(request)
  assertObject(request, '$')
  if (!REPEATABILITY_CLASSES.includes(request.repeatabilityClass)) throw new CalibrationError('CALIBRATION_CLASS_INVALID', 'repeatabilityClass')
  if (!['DOG', 'CAT'].includes(request.species)) throw new CalibrationError('CALIBRATION_SCHEMA_INVALID', 'species')
  if (!Array.isArray(request.runs) || request.runs.length === 0) throw new CalibrationError('CALIBRATION_SCHEMA_INVALID', 'runs')
  if (!DATASET_SOURCE_CLASSES.includes(request.datasetSourceClass)) throw new CalibrationError('DATASET_SOURCE_INVALID', 'datasetSourceClass')
  if (request.datasetSourceClass === 'USER_PRODUCTION_DATA') throw new CalibrationError('USER_PRODUCTION_DATA_FORBIDDEN', 'datasetSourceClass')
  for (const run of request.runs) {
    assertObject(run, 'runs[]')
    assertObject(run.providerProvenance, 'runs[].providerProvenance')
    assertObject(run.captureContext, 'runs[].captureContext')
    assertObject(run.signalValues, 'runs[].signalValues')
    assertObject(run.coverageLedger, 'runs[].coverageLedger')
    for (const key of PROVIDER_KEYS) if (typeof run.providerProvenance[key] !== 'string') throw new CalibrationError('CALIBRATION_SCHEMA_INVALID', `providerProvenance.${key}`)
    for (const key of CAPTURE_KEYS) if (!(key in run.captureContext)) throw new CalibrationError('CAPTURE_CONTEXT_INCOMPLETE', `captureContext.${key}`)
  }
  validateIdentity(request)
  validateProviderParity(request.runs)
}

function pairIndexes(runCount, requestedPairs) {
  if (requestedPairs) return requestedPairs
  return Array.from({ length: Math.max(0, runCount - 1) }, (_, index) => [index, index + 1])
}

function signalRecord(request, signalId) {
  const rawTechnicalValues = request.runs.map((run) => {
    const entry = run.signalValues[signalId]
    return entry?.availability === 'OBSERVED' && Number.isFinite(entry.value) ? entry.value : null
  })
  const pairs = pairIndexes(request.runs.length, request.pairs)
  const pairedDifferences = pairs.map(([a, b]) => {
    const left = rawTechnicalValues[a]
    const right = rawTechnicalValues[b]
    return left === null || right === null
      ? { pair: [a, b], availability: 'UNKNOWN', value: null, reasonCode: 'UNKNOWN_PROPAGATED' }
      : { pair: [a, b], availability: 'OBSERVED', value: right - left, reasonCode: null }
  })
  const absoluteDifferences = pairedDifferences.map((entry) => ({ ...entry, value: entry.value === null ? null : Math.abs(entry.value) }))
  const relativeTechnicalDifferences = pairedDifferences.map((entry) => ({
    pair: entry.pair,
    availability: 'UNKNOWN',
    value: null,
    label: 'TECHNICAL_CHANGE_ONLY',
    reasonCodes: entry.availability === 'UNKNOWN' ? ['UNKNOWN_PROPAGATED', 'POLICY_VALUE_REQUIRED'] : ['RELATIVE_DENOMINATOR_UNSAFE', 'POLICY_VALUE_REQUIRED'],
  }))
  const observedDifferences = pairedDifferences.filter((entry) => entry.availability === 'OBSERVED').map((entry) => entry.value)
  const observedRaw = rawTechnicalValues.filter((value) => value !== null)
  const minAbsolutePairValues = pairs.map(([a, b]) => {
    const left = rawTechnicalValues[a]
    const right = rawTechnicalValues[b]
    return left === null || right === null ? null : Math.min(Math.abs(left), Math.abs(right))
  })
  return {
    signalId,
    rawTechnicalValues,
    pairedDifferences,
    absoluteDifferences,
    relativeTechnicalDifferences,
    sampleCount: observedRaw.length,
    distributionSummary: {
      rawValues: summarizeDistribution(observedRaw),
      pairedDifferences: summarizeDistribution(observedDifferences),
      absoluteDifferences: summarizeDistribution(observedDifferences.map(Math.abs)),
    },
    candidateToleranceEvidence: { status: 'CANDIDATE_TOLERANCE_EVIDENCE', distribution: summarizeDistribution(observedDifferences.map(Math.abs)), approvedThreshold: null },
    relativeDenominatorEvidence: { status: 'RELATIVE_DENOMINATOR_STUDY_EVIDENCE', minAbsolutePairValues, distribution: summarizeDistribution(minAbsolutePairValues.filter((value) => value !== null)), approvedThreshold: null },
  }
}

function aggregateCoverage(runs) {
  const fields = ['expectedFrames', 'usableFrames', 'rejectedFrames', 'detectorMisses', 'landmarkOpportunities', 'observed', 'estimated', 'unknown', 'outOfFrame', 'sideAmbiguity', 'cameraMotionSuppression', 'cueContactExclusions']
  return Object.fromEntries(fields.map((field) => [field, {
    byRun: runs.map((run) => run.coverageLedger[field]),
    total: runs.reduce((sum, run) => sum + run.coverageLedger[field], 0),
  }]))
}

function captureSensitivity(request) {
  if (request.repeatabilityClass !== 'CAPTURE_CONDITION_SENSITIVITY') return null
  const baseline = request.runs[0].captureContext
  return request.runs.slice(1).map((run, index) => {
    const changedDimensions = CAPTURE_KEYS.filter((key) => run.captureContext[key] !== baseline[key])
    return { runIndex: index + 1, changedDimensions, validOneVariableExperiment: changedDimensions.length === 1 }
  })
}

function paceEvidence(runs) {
  const values = runs.map((run) => run.paceProxy).filter(Number.isFinite)
  return { status: 'PACE_CALIBRATION_EVIDENCE', rawTechnicalProxies: values, distributionSummary: summarizeDistribution(values), approvedBands: null, reasonCode: 'SPEED_PACE_POLICY_REQUIRED' }
}

function datasetLedger(request) {
  return Object.fromEntries(DATASET_SOURCE_CLASSES.map((sourceClass) => [sourceClass, {
    recordCount: sourceClass === request.datasetSourceClass ? request.runs.length : 0,
    representedAsRealDeviceValidation: sourceClass === 'AUTHORIZED_REAL_DEVICE' && request.datasetSourceClass === sourceClass,
  }]))
}

export function createCalibrationRecord(request) {
  try {
    validateRequest(request)
    const signalIds = [...new Set(request.runs.flatMap((run) => Object.keys(run.signalValues)))].sort()
    const signals = signalIds.map((signalId) => signalRecord(request, signalId))
    const record = {
      contractVersion: RECORD_VERSION,
      calibrationRecordId: request.calibrationRecordId,
      petIdentityRef: request.petIdentityRef,
      species: request.species,
      evidenceRefs: request.runs.map((run) => run.evidenceRef),
      runLedger: request.runs.map((run, runIndex) => ({
        runIndex,
        evidenceRef: run.evidenceRef,
        samplingOffset: run.samplingOffset ?? null,
        captureContext: run.captureContext,
        signalValues: run.signalValues,
      })),
      captureContext: request.runs.map((run) => run.captureContext),
      repeatabilityClass: request.repeatabilityClass,
      variationLabel: request.repeatabilityClass === 'CROSS_SESSION_NATURAL_VARIATION' ? 'OBSERVED_TECHNICAL_VARIATION' : null,
      signalRecords: signals,
      coverageLedger: aggregateCoverage(request.runs),
      rejectionLedger: request.runs.map((run) => ({ evidenceRef: run.evidenceRef, rejectedFrames: run.coverageLedger.rejectedFrames })),
      unknownLedger: request.runs.map((run) => ({ evidenceRef: run.evidenceRef, unknown: run.coverageLedger.unknown, outOfFrame: run.coverageLedger.outOfFrame })),
      providerProvenance: request.runs[0].providerProvenance,
      policyVersions: request.policyVersions,
      sampleCount: request.runs.length,
      distributionSummary: Object.fromEntries(signals.map((signal) => [signal.signalId, signal.distributionSummary])),
      captureSensitivityMatrix: captureSensitivity(request),
      paceCalibrationEvidence: paceEvidence(request.runs),
      datasetLedger: datasetLedger(request),
      limitations: ['NO_THRESHOLD_APPROVED', 'NO_DIRECTIONAL_INTERPRETATION', 'NO_BIOLOGICAL_INTERPRETATION'],
      digest: { availability: 'UNKNOWN', value: null, reasonCodes: ['POLICY_VALUE_REQUIRED'] },
    }
    return canonicalize(record)
  } catch (error) {
    if (!(error instanceof CalibrationError)) throw error
    return canonicalize({ contractVersion: RECORD_VERSION, calibrationRecordId: request?.calibrationRecordId ?? null, status: 'CALIBRATION_REJECTED', reasonCodes: [error.reasonCode], rejectionPath: error.path, digest: { availability: 'UNKNOWN', value: null, reasonCodes: ['POLICY_VALUE_REQUIRED'] } })
  }
}
