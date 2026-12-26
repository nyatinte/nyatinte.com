let pending: Promise<WebAssembly.Module> | null = null;

async function compilePhysics(): Promise<WebAssembly.Module> {
  const { default: dataUrl } = await import("./physics/pogo.wasm?url&inline");
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  return WebAssembly.compile(
    Uint8Array.from(binary, (character) => character.charCodeAt(0)),
  );
}

export function loadPhysics(): Promise<WebAssembly.Module> {
  pending ??= compilePhysics();
  return pending;
}
