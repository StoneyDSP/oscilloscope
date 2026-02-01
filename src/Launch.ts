import { Oscilloscope } from "./lib/Oscilloscope";
import { addAudioWorkletModule } from "./lib/utils/addAudioWorkletModule";
import { createAudioContext } from "./lib/utils/createAudioContext";
import { createAudioWorkletNode } from "./lib/utils/createAudioWorkletNode";
import { getAudioWorklet } from "./lib/utils/getAudioWorklet";
export { addAudioWorkletModule } from "./lib/utils/addAudioWorkletModule";
export { connectAudioWorkletNode } from "./lib/utils/connectAudioWorkletNode";
export { createAudioContext } from "./lib/utils/createAudioContext";
export { createAudioWorkletNode } from "./lib/utils/createAudioWorkletNode";
export { getAudioWorklet } from "./lib/utils/getAudioWorklet";

export function Launch(
  moduleURL: string | URL,
  name: string,
  options: {
    audioContextOptions?: AudioContextOptions | undefined;
    workletOptions?: WorkletOptions | undefined;
    audioWorkletNodeOptions?: AudioWorkletNodeOptions | undefined;
  }
): () => void {
  const { audioContextOptions, audioWorkletNodeOptions, workletOptions } =
    options;

  const audioContext: AudioContext = createAudioContext(audioContextOptions);
  const audioWorklet: AudioWorklet = getAudioWorklet(audioContext);

  let cv: HTMLCanvasElement | null = null;
  let scope: Oscilloscope | null = null;
  let master: GainNode | null = null;
  let workletNodeL: AudioWorkletNode | null = null;
  let workletNodeR: AudioWorkletNode | null = null;
  let started: boolean = false;

  // ---- App
  const app = document.getElementById("app") as HTMLDivElement;
  app.style.width = "100vw";
  app.style.height = "100vh";
  app.style.background = "black";
  app.style.textAlign = "center";
  app.style.lineHeight = "100vh";
  app.style.color = "white";
  app.style.fontSize = "xx-large";
  app.innerHTML = "Click me!";

  // ---- Canvas
  cv = document.createElement("canvas");
  cv.id = "spectrum";
  cv.style.position = "fixed";
  cv.style.left = "0";
  cv.style.top = "0";
  cv.style.width = "100vw";
  cv.style.height = "100vh";
  cv.style.display = "block";
  cv.style.background = "black";

  const onClick: () => Promise<void> = async () => {
    // First click: build graph + resume audio, once
    if (!started) {
      started = true;

      // ---- App
      app.style.display = "none";
      app.style = "";
      app.innerHTML = "";

      // ---- Canvas
      document.body.appendChild(cv);

      await addAudioWorkletModule(audioWorklet, moduleURL, workletOptions);

      master = audioContext.createGain();

      workletNodeL = createAudioWorkletNode(
        audioContext,
        name,
        audioWorkletNodeOptions
      );
      workletNodeR = createAudioWorkletNode(
        audioContext,
        name,
        audioWorkletNodeOptions
      );

      // Route them into a stereo signal
      const merger = new ChannelMergerNode(audioContext, {
        numberOfInputs: 2,
      });

      workletNodeL.connect(merger, 0, 0); // to Left
      workletNodeR.connect(merger, 0, 1); // to Right

      const oscOptions = {
        freq: 220,
      };

      workletNodeL.parameters.get("frequency")!.value = oscOptions.freq;
      workletNodeR.parameters.get("frequency")!.value = oscOptions.freq;

      workletNodeL.parameters.get("wave")!.value = 0;
      workletNodeR.parameters.get("wave")!.value = 3;

      // Now send stereo to your oscilloscope and/or speakers
      // Example:
      // merger.connect(scopeNode);
      // merger.connect(ctx.destination);
      merger.connect(master);

      // workletNodeL.connect(master);
      // workletNodeR.connect(master);

      scope = Oscilloscope.createOscilloscope(audioContext, master, cv);

      scope.setFFTSize(8192);
      scope.setTriggerSource("L");
      scope.setSmoothingTimeConstant(1);
      scope.setPersistence(0.5);
      scope.setTriggerEnabled(true);
      scope.setMode("LR");

      master.connect(audioContext.destination);

      // Resume
      if (audioContext.state !== "running") {
        await audioContext.resume();
      }
      return;
    }

    // Later clicks: keep the toggle if needed
    if (audioContext.state === "running") {
      await audioContext.suspend();
    } else if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
  };

  document.addEventListener("click", onClick);

  // Cleanup for HMR / navigation
  const destroy: () => void = () => {
    document.removeEventListener("click", onClick);

    try {
      scope?.destroy();
    } catch (e) {
      console.error(e);
    }
    try {
      workletNodeL?.disconnect();
      workletNodeR?.disconnect();
    } catch (e) {
      console.error(e);
    }
    try {
      master?.disconnect();
    } catch (e) {
      console.error(e);
    }
    try {
      cv?.remove();
    } catch (e) {
      console.error(e);
    }

    // Optional: fully close the context
    try {
      void audioContext.close();
    } catch (e) {
      console.error(e);
    }
  };

  return destroy;
}
