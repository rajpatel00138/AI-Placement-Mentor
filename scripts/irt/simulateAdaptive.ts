import {
  Item,
  probCorrect,
  estimateThetaEAP,
  selectNextItem,
} from "../../src/lib/irt/irt2pl";

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number): number {
  let u1 = rng();
  while (u1 <= 1e-12) {
    u1 = rng();
  }
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function sampleDistinctIndices(
  total: number,
  k: number,
  rng: () => number
): number[] {
  const arr = Array.from({ length: total }, (_, idx) => idx);
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rng() * (total - i));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr.slice(0, k);
}

type Strategy = "Random" | "Fixed" | "Adaptive";
const LENGTHS = [5, 10, 15, 20] as const;

function main() {
  const rng = mulberry32(12345);
  const numStudents = 1000;
  const poolSize = 200;

  const trueThetas: number[] = [];
  for (let s = 0; s < numStudents; s++) {
    trueThetas.push(sampleNormal(rng));
  }

  const pool: Item[] = [];
  for (let i = 0; i < poolSize; i++) {
    const a = Math.exp(0 + 0.3 * sampleNormal(rng));
    const b = sampleNormal(rng);
    pool.push({ a, b });
  }

  // Pre-draw Bernoulli responses for each (student, item) so all strategies
  // observe consistent underlying student responses for any given item.
  const responseMatrix: boolean[][] = Array.from({ length: numStudents }, (_, s) =>
    pool.map((item) => rng() < probCorrect(trueThetas[s], item))
  );

  const strategies: Strategy[] = ["Random", "Fixed", "Adaptive"];
  const rmseResults: Record<Strategy, Record<number, number>> = {
    Random: {},
    Fixed: {},
    Adaptive: {},
  };
  const maeResults: Record<Strategy, Record<number, number>> = {
    Random: {},
    Fixed: {},
    Adaptive: {},
  };

  for (const strategy of strategies) {
    for (const k of LENGTHS) {
      let sqErrSum = 0;
      let absErrSum = 0;

      for (let s = 0; s < numStudents; s++) {
        const responses: { item: Item; correct: boolean }[] = [];

        if (strategy === "Random") {
          const picked = sampleDistinctIndices(poolSize, k, rng);
          for (const idx of picked) {
            responses.push({ item: pool[idx], correct: responseMatrix[s][idx] });
          }
        } else if (strategy === "Fixed") {
          for (let idx = 0; idx < k; idx++) {
            responses.push({ item: pool[idx], correct: responseMatrix[s][idx] });
          }
        } else {
          const answered = new Set<number>();
          let currentTheta = 0;
          for (let step = 0; step < k; step++) {
            const nextIdx = selectNextItem(currentTheta, pool, answered);
            answered.add(nextIdx);
            responses.push({
              item: pool[nextIdx],
              correct: responseMatrix[s][nextIdx],
            });
            currentTheta = estimateThetaEAP(responses);
          }
        }

        const estTheta = estimateThetaEAP(responses);
        const err = estTheta - trueThetas[s];
        sqErrSum += err * err;
        absErrSum += Math.abs(err);
      }

      rmseResults[strategy][k] = Math.sqrt(sqErrSum / numStudents);
      maeResults[strategy][k] = absErrSum / numStudents;
    }
  }

  console.log("=== RMSE Table ===");
  console.log("Strategy\tk=5\tk=10\tk=15\tk=20");
  for (const strategy of strategies) {
    const row = LENGTHS.map((k) => rmseResults[strategy][k].toFixed(4)).join("\t");
    console.log(`${strategy}\t${row}`);
  }

  console.log("\n=== MAE Table ===");
  console.log("Strategy\tk=5\tk=10\tk=15\tk=20");
  for (const strategy of strategies) {
    const row = LENGTHS.map((k) => maeResults[strategy][k].toFixed(4)).join("\t");
    console.log(`${strategy}\t${row}`);
  }

  const adaptiveK10 = rmseResults.Adaptive[10].toFixed(4);
  const randomK10 = rmseResults.Random[10].toFixed(4);
  const fixedK10 = rmseResults.Fixed[10].toFixed(4);
  console.log(`\nRandom: k=10 adaptive RMSE is ${adaptiveK10} vs random ${randomK10}`);
  console.log(`Fixed: k=10 adaptive RMSE is ${adaptiveK10} vs fixed ${fixedK10}`);
  console.log(`Adaptive: k=10 adaptive RMSE is ${adaptiveK10} vs random ${randomK10}`);

  const assert1 = rmseResults.Adaptive[10] < rmseResults.Random[10];
  console.log(
    `\nAssertion 1 (k=10 adaptive RMSE < random RMSE): ${assert1 ? "PASS" : "FAIL"} (${adaptiveK10} vs ${randomK10})`
  );

  const adaptiveK20 = rmseResults.Adaptive[20].toFixed(4);
  const assert2 = rmseResults.Adaptive[20] < 0.5;
  console.log(
    `Assertion 2 (k=20 adaptive RMSE < 0.5): ${assert2 ? "PASS" : "FAIL"} (${adaptiveK20})`
  );
}

main();
