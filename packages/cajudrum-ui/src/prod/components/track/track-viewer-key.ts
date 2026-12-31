export function getTrackViewerKey(trackId:number, instrumentId:string): string {
  return `${trackId}:${instrumentId}`;
}
