import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { Vector2 } from "three";

/** A bloom pass over the whole frame, in place of the renderer's own draw. */
export interface Composer {
  render(): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

/**
Loads the bloom the "2004" look draws with. The code is a separate chunk, so
it is fetched only when the look is first switched on.
*/
export async function loadBloom(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  width: number,
  height: number
): Promise<Composer> {
  const [
    { EffectComposer },
    { RenderPass },
    { UnrealBloomPass },
    { OutputPass },
  ] = await Promise.all([
    import("three/addons/postprocessing/EffectComposer.js"),
    import("three/addons/postprocessing/RenderPass.js"),
    import("three/addons/postprocessing/UnrealBloomPass.js"),
    import("three/addons/postprocessing/OutputPass.js"),
  ]);
  const built = new EffectComposer(renderer);
  built.setPixelRatio(renderer.getPixelRatio());
  built.addPass(new RenderPass(scene, camera));
  built.addPass(
    new UnrealBloomPass(new Vector2(width, height), 0.8, 0.5, 0.78)
  );
  built.addPass(new OutputPass());
  built.setSize(width, height);
  return built;
}
