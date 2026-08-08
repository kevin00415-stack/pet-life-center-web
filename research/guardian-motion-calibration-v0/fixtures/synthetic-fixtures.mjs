export function makeSyntheticRun(id, value, overrides = {}) {
  return {
    evidenceRef: `synthetic-evidence-${id}`,
    petRef: 'synthetic-pet-001',
    samplingOffset: overrides.samplingOffset ?? 0,
    providerProvenance: {
      detector: 'synthetic-detector-v1',
      poseProvider: 'synthetic-provider-v1',
      model: 'synthetic-model-v1',
      adapter: 'synthetic-adapter-v1',
      skeleton: 'guardian-motion-skeleton-v2',
      geometry: 'guardian-motion-geometry-v2',
      temporal: 'guardian-motion-temporal-v1',
    },
    captureContext: {
      viewpoint: 'LEFT_LATERAL',
      cameraDistance: 'CONTROLLED_REFERENCE',
      lighting: 'ADEQUATE_STABLE',
      cameraMotion: 'BELOW_SUPPRESSION_GATE',
      surface: 'HARD_LEVEL',
      paceContext: 'STATIONARY',
      occlusion: 'NONE_OR_MINIMAL',
      frameTiming: 'VALID_MONOTONIC',
      clipDuration: 'SYNTHETIC_FIXED_WINDOW',
      activityState: 'STANDING',
      leash: 'ABSENT',
      ownerInteraction: 'NONE_OBSERVED',
      device: 'SYNTHETIC_GENERATOR',
      visibility: 'WHOLE_BODY',
      ...overrides.captureContext,
    },
    signalValues: {
      BODY_AXIS_VARIATION: { availability: 'OBSERVED', value, unit: 'normalized_technical_unit' },
      ...overrides.signalValues,
    },
    coverageLedger: {
      expectedFrames: 10,
      usableFrames: 10,
      rejectedFrames: 0,
      detectorMisses: 0,
      landmarkOpportunities: 260,
      observed: 260,
      estimated: 0,
      unknown: 0,
      outOfFrame: 0,
      sideAmbiguity: 0,
      cameraMotionSuppression: 0,
      cueContactExclusions: 0,
      ...overrides.coverageLedger,
    },
    paceProxy: overrides.paceProxy ?? 0,
  }
}

export function makeCalibrationRequest(repeatabilityClass = 'PIPELINE_REPEATABILITY', values = [1, 1, 1]) {
  return {
    calibrationRecordId: `synthetic-${repeatabilityClass.toLowerCase()}`,
    petIdentityRef: { petRef: 'synthetic-pet-001', status: 'CONFIRMED', identityReceiptRefs: ['synthetic-receipt-001'] },
    species: 'DOG',
    datasetSourceClass: 'SYNTHETIC',
    repeatabilityClass,
    runs: values.map((value, index) => makeSyntheticRun(index, value)),
    policyVersions: {
      comparisonCore: 'guardian-motion-comparison-fail-closed-core-v0',
      neutralTolerance: 'UNAPPROVED',
      relativeDenominator: 'UNAPPROVED',
      speedPaceBands: 'UNAPPROVED',
    },
  }
}
