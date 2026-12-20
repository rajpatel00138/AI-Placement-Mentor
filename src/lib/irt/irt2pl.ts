// Note: `a` (discrimination) and `b` (difficulty) in this file are 2PL IRT model parameters.
// The parameter values used in production before calibration are initial priors, not calibrated estimates.

export type Item = {
  a: number;
  b: number;
};

export function probCorrect(theta: number, item: Item): number {
  return 1 / (1 + Math.exp(-item.a * (theta - item.b)));
}

export function itemInformation(theta: number, item: Item): number {
  const p = probCorrect(theta, item);
  return item.a * item.a * p * (1 - p);
}

export function estimateThetaEAP(
  responses: { item: Item; correct: boolean }[]
): number {
  if (responses.length === 0) {
    return 0;
  }

  const gridMin = -4;
  const step = 0.05;
  const steps = 160; // -4 to 4 inclusive in steps of 0.05

  const thetas: number[] = new Array(steps + 1);
  const logPosts: number[] = new Array(steps + 1);
  let maxLogPost = -Infinity;

  for (let i = 0; i <= steps; i++) {
    const t = Number((gridMin + i * step).toFixed(2));
    thetas[i] = t;

    // Standard normal N(0, 1) unnormalized log prior: -t^2 / 2
    let logPost = -0.5 * t * t;

    for (let j = 0; j < responses.length; j++) {
      const r = responses[j];
      const rawP = probCorrect(t, r.item);
      const p = Math.min(1 - 1e-15, Math.max(1e-15, rawP));
      logPost += Math.log(r.correct ? p : 1 - p);
    }

    logPosts[i] = logPost;
    if (logPost > maxLogPost) {
      maxLogPost = logPost;
    }
  }

  let weightSum = 0;
  let weightedThetaSum = 0;

  for (let i = 0; i <= steps; i++) {
    const w = Math.exp(logPosts[i] - maxLogPost);
    weightSum += w;
    weightedThetaSum += thetas[i] * w;
  }

  return weightSum > 0 ? weightedThetaSum / weightSum : 0;
}

export function selectNextItem(
  theta: number,
  pool: Item[],
  answeredIndices: Set<number>
): number {
  let bestIndex = -1;
  let bestInfo = -Infinity;

  for (let i = 0; i < pool.length; i++) {
    if (answeredIndices.has(i)) {
      continue;
    }
    const info = itemInformation(theta, pool[i]);
    if (info > bestInfo) {
      bestInfo = info;
      bestIndex = i;
    }
  }

  if (bestIndex === -1) {
    throw new Error("No unanswered item remains in the pool.");
  }

  return bestIndex;
}
