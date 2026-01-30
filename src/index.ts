import {
  audioContextOptions,
  audioWorkletNodeOptions,
  workletOptions,
} from "#options.json";
import { Launch } from "./Launch";

import workletUrl from "./processors/multi-wave-osc-processor?worker&url";

void Launch(workletUrl, "multi-wave-osc-processor", {
  audioContextOptions: audioContextOptions satisfies AudioContextOptions,
  workletOptions: workletOptions satisfies WorkletOptions,
  audioWorkletNodeOptions:
    audioWorkletNodeOptions satisfies AudioWorkletNodeOptions,
});
