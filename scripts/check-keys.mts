// Shows which keys are filled in, by name only. It never prints a value.
import { keyStatus } from "../packages/shared/src/keys.ts";

for (const { name, step, filled } of keyStatus(process.env)) {
  console.log(`${filled ? "filled " : "missing"}  step ${step}  ${name}`);
}
