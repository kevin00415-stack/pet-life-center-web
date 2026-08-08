import assert from 'node:assert/strict'
import test from 'node:test'

import { createCalibrationRecord, summarizeDistribution } from '../src/calibration-harness.mjs'
import { makeCalibrationRequest, makeSyntheticRun } from '../fixtures/synthetic-fixtures.mjs'

function signal(record) {
  return record.signalRecords.find((entry) => entry.signalId === 'BODY_AXIS_VARIATION')
}

test('1. identical analytical input is deterministic with zero technical differences', () => {
  const request = makeCalibrationRequest('PIPELINE_REPEATABILITY', [2, 2, 2])
  const a = createCalibrationRecord(request)
  const b = createCalibrationRecord(structuredClone(request))
  assert.deepEqual(a, b)
  assert.deepEqual(signal(a).pairedDifferences.map((entry) => entry.value), [0, 0])
})

test('2. distribution keeps full count, mean, median, standard deviation, MAD, range, and quantiles', () => {
  const summary = summarizeDistribution([1, 2, 3, 4, 5])
  assert.equal(summary.count, 5)
  assert.equal(summary.mean, 3)
  assert.equal(summary.median, 3)
  assert.equal(summary.mad, 1)
  assert.equal(summary.minimum, 1)
  assert.equal(summary.maximum, 5)
  assert.equal(summary.quantiles.q50, 3)
  assert.ok(summary.standardDeviation > 0)
})

test('3. UNKNOWN signal values remain null and are excluded from numeric distributions', () => {
  const request = makeCalibrationRequest()
  request.runs[1].signalValues.BODY_AXIS_VARIATION = { availability: 'UNKNOWN', value: null, unit: 'normalized_technical_unit' }
  const result = signal(createCalibrationRecord(request))
  assert.deepEqual(result.rawTechnicalValues, [1, null, 1])
  assert.equal(result.sampleCount, 2)
  assert.equal(result.pairedDifferences[0].value, null)
})

test('4. rejected opportunities remain in coverage denominators', () => {
  const request = makeCalibrationRequest()
  request.runs[0].coverageLedger.usableFrames = 7
  request.runs[0].coverageLedger.rejectedFrames = 3
  const ledger = createCalibrationRecord(request).coverageLedger
  assert.deepEqual(ledger.expectedFrames.byRun, [10, 10, 10])
  assert.deepEqual(ledger.rejectedFrames.byRun, [3, 0, 0])
  assert.equal(ledger.expectedFrames.total, 30)
})

test('5. reversing a pair reverses signed difference and preserves absolute difference', () => {
  const forward = signal(createCalibrationRecord(makeCalibrationRequest('SAME_SESSION_REPEATABILITY', [1, 4])))
  const reverse = signal(createCalibrationRecord(makeCalibrationRequest('SAME_SESSION_REPEATABILITY', [4, 1])))
  assert.equal(forward.pairedDifferences[0].value, -reverse.pairedDifferences[0].value)
  assert.equal(forward.absoluteDifferences[0].value, reverse.absoluteDifferences[0].value)
})

test('6. product and intervention context is rejected recursively', () => {
  const request = makeCalibrationRequest()
  request.metadata = { supplement: 'forbidden' }
  assert.deepEqual(createCalibrationRecord(request).reasonCodes, ['PRODUCT_CONTEXT_FORBIDDEN'])
})

test('7. no directional result is emitted anywhere', () => {
  const output = createCalibrationRecord(makeCalibrationRequest('CROSS_SESSION_NATURAL_VARIATION', [1, 2, 0.5]))
  const scalars = []
  const visit = (value) => {
    if (Array.isArray(value)) return value.forEach(visit)
    if (value && typeof value === 'object') return Object.values(value).forEach(visit)
    scalars.push(value)
  }
  visit(output)
  for (const forbidden of ['INCREASED', 'DECREASED', 'STABLE', 'IMPROVED', 'DECLINED']) assert.equal(scalars.includes(forbidden), false)
})

test('8. no threshold is automatically approved', () => {
  const result = signal(createCalibrationRecord(makeCalibrationRequest('SAME_SESSION_REPEATABILITY', [1, 1.1, 0.9])))
  assert.equal(result.candidateToleranceEvidence.status, 'CANDIDATE_TOLERANCE_EVIDENCE')
  assert.equal(result.candidateToleranceEvidence.approvedThreshold, null)
})

test('9. repeatability classes remain distinct', () => {
  for (const cls of ['PIPELINE_REPEATABILITY', 'SAME_CLIP_RESAMPLING', 'SAME_SESSION_REPEATABILITY', 'CROSS_SESSION_NATURAL_VARIATION', 'CAPTURE_CONDITION_SENSITIVITY']) {
    assert.equal(createCalibrationRecord(makeCalibrationRequest(cls)).repeatabilityClass, cls)
  }
})

test('10. same-pet identity is enforced for repeated-recording classes', () => {
  const request = makeCalibrationRequest('SAME_SESSION_REPEATABILITY')
  request.runs[1].petRef = 'different-pet'
  assert.deepEqual(createCalibrationRecord(request).reasonCodes, ['PET_IDENTITY_NOT_CONFIRMED'])
})

test('11. provider and policy generation parity is enforced', () => {
  const request = makeCalibrationRequest()
  request.runs[1].providerProvenance.model = 'different-model'
  assert.deepEqual(createCalibrationRecord(request).reasonCodes, ['ESTIMATOR_POLICY_MISMATCH'])
})

test('12. same-clip resampling retains each offset run and distribution', () => {
  const request = makeCalibrationRequest('SAME_CLIP_RESAMPLING', [1, 1.1, 0.9])
  request.runs.forEach((run, index) => { run.samplingOffset = index })
  const record = createCalibrationRecord(request)
  assert.equal(record.sampleCount, 3)
  assert.deepEqual(record.runLedger.map((run) => run.samplingOffset), [0, 1, 2])
  assert.equal(signal(record).rawTechnicalValues.length, 3)
  assert.equal(signal(record).distributionSummary.rawValues.count, 3)
})

test('13. capture sensitivity matrix accepts only one changed dimension', () => {
  const request = makeCalibrationRequest('CAPTURE_CONDITION_SENSITIVITY', [1, 1.2])
  request.runs[1].captureContext.lighting = 'LOW'
  const row = createCalibrationRecord(request).captureSensitivityMatrix[0]
  assert.deepEqual(row.changedDimensions, ['lighting'])
  assert.equal(row.validOneVariableExperiment, true)
})

test('14. cross-pet data is isolated as population reference research', () => {
  const request = makeCalibrationRequest('POPULATION_REFERENCE_RESEARCH', [1, 2])
  request.runs[1].petRef = 'population-pet-002'
  const record = createCalibrationRecord(request)
  assert.equal(record.repeatabilityClass, 'POPULATION_REFERENCE_RESEARCH')
  assert.notEqual(record.status, 'CALIBRATION_REJECTED')
})

test('15. production user data is rejected', () => {
  const request = makeCalibrationRequest()
  request.datasetSourceClass = 'USER_PRODUCTION_DATA'
  assert.deepEqual(createCalibrationRecord(request).reasonCodes, ['USER_PRODUCTION_DATA_FORBIDDEN'])
})

test('16. pace evidence preserves proxies without creating bands', () => {
  const request = makeCalibrationRequest('SAME_SESSION_REPEATABILITY')
  request.runs = [makeSyntheticRun(0, 1, { paceProxy: 0.2 }), makeSyntheticRun(1, 1, { paceProxy: 0.25 })]
  const evidence = createCalibrationRecord(request).paceCalibrationEvidence
  assert.deepEqual(evidence.rawTechnicalProxies, [0.2, 0.25])
  assert.equal(evidence.approvedBands, null)
})

test('17. relative denominator study records symmetric min-absolute evidence without threshold', () => {
  const request = makeCalibrationRequest('SAME_SESSION_REPEATABILITY', [-0.01, 0.02])
  const evidence = signal(createCalibrationRecord(request)).relativeDenominatorEvidence
  assert.deepEqual(evidence.minAbsolutePairValues, [0.01])
  assert.equal(evidence.approvedThreshold, null)
})
