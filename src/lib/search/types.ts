export interface SearchSegment {
  mark: boolean;
  text: string;
}

export interface SearchResult {
  excerptSegments: Array<SearchSegment>;
  slug: string;
  title: string;
}
