/** Own exactly one explicit camera session, including late permission responses. */
export class CameraSession {
  private generation = 0;
  private stream: MediaStream | null = null;
  private release() { this.stream?.getTracks().forEach(track => track.stop()); this.stream = null; }
  async open(acquire: () => Promise<MediaStream>): Promise<MediaStream | null> {
    const request = ++this.generation;
    this.release();
    const media = await acquire();
    if (request !== this.generation) { media.getTracks().forEach(track => track.stop()); return null; }
    this.release(); this.stream = media; return media;
  }
  stop() { this.generation++; this.release(); }
}
