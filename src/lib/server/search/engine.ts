export interface SearchFields {
  content: string;
  description: string;
  title: string;
}

interface SearchExports extends WebAssembly.Exports {
  __wasm_call_ctors: () => void;
  blood_alloc: (size: number, align: number) => number;
  memory: WebAssembly.Memory;
  search_build: (
    corpus: number,
    corpusLength: number,
    out: number,
    outLength: number,
  ) => number;
  search_query: (
    corpus: number,
    corpusLength: number,
    index: number,
    indexLength: number,
    query: number,
    queryLength: number,
    out: number,
    outLength: number,
  ) => number;
}

const queryCapacity = 1024;
const whitespace = /\s+/gu;

function fold(text: string) {
  return text.normalize("NFKC").toLowerCase().replaceAll(whitespace, " ");
}

export function createSearchEngine<Document extends SearchFields>(
  module: WebAssembly.Module,
  documents: ReadonlyArray<Document>,
  limit = 10,
) {
  const wasm = new WebAssembly.Instance(module).exports as SearchExports;
  wasm.__wasm_call_ctors();

  function allocate(size: number) {
    const pointer = wasm.blood_alloc(size, 16) >>> 0;
    if (pointer === 0) {
      throw new Error(`Search engine could not allocate ${size} bytes`);
    }
    return pointer;
  }

  const corpus = new TextEncoder().encode(
    documents
      .map(
        ({ content, description, title }) =>
          `${[title, description, content].map(fold).join("\t")}\n`,
      )
      .join(""),
  );
  const corpusPointer = allocate(corpus.length);
  new Uint8Array(wasm.memory.buffer).set(corpus, corpusPointer);

  const indexCapacity = corpus.length * 16 + 65_536;
  const indexPointer = allocate(indexCapacity);
  const indexLength =
    wasm.search_build(
      corpusPointer,
      corpus.length,
      indexPointer,
      indexCapacity,
    ) >>> 0;
  if (indexLength === 0) {
    throw new Error("Search index does not fit in the allocated memory");
  }

  const queryPointer = allocate(queryCapacity);
  const resultLength = limit * 2;
  const resultPointer = allocate(resultLength * Uint32Array.BYTES_PER_ELEMENT);

  return (query: string): Array<Document> => {
    const { written } = new TextEncoder().encodeInto(
      fold(query),
      new Uint8Array(wasm.memory.buffer, queryPointer, queryCapacity),
    );
    const count = wasm.search_query(
      corpusPointer,
      corpus.length,
      indexPointer,
      indexLength,
      queryPointer,
      written,
      resultPointer,
      resultLength,
    );
    const results = new Uint32Array(
      wasm.memory.buffer,
      resultPointer,
      resultLength,
    );
    return Array.from(
      { length: count },
      (_, rank) => documents[results[rank * 2]],
    );
  };
}
