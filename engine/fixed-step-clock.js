export function createFixedStepClock(step = 1 / 60, maxCatchup = 0.25, maxSteps = 15) {
  let accumulator = 0;
  let lastTimestamp = 0;

  return {
    advance(timestamp, timeScale, update) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const realDt = Math.min(
        maxCatchup,
        Math.max(0, (timestamp - lastTimestamp) / 1000)
      );
      lastTimestamp = timestamp;
      accumulator += realDt * Math.max(0, timeScale);

      let steps = 0;
      while (accumulator >= step && steps < maxSteps) {
        update(step, steps);
        accumulator -= step;
        steps++;
      }

      if (steps === maxSteps && accumulator >= step) {
        accumulator %= step;
      }

      return {
        realDt,
        steps,
        simulationDt: steps * step,
        alpha: accumulator / step
      };
    },
    reset(timestamp = 0) {
      lastTimestamp = timestamp;
      accumulator = 0;
    }
  };
}
